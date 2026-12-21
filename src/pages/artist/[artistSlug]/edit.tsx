import { type SubmitEvent, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";

import { skipToken, useApolloClient, useQuery } from "@apollo/client/react";

import { LoginGate } from "@/components/auth/LoginGate";
import { Column, Row } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { ArtistSummaryCard } from "@/components/card/ArtistSummaryCard";
import { applyContentDeletes } from "@/components/form/animeDeletes";
import { resourceFormResource, toArtistChoice, toResourceFields } from "@/components/form/animeEditorData";
import { saveArtistEditor, savePublishedArtist, type UpsertProgress } from "@/components/form/animeUpserts";
import { type ArtistChoice, ArtistForm, type ArtistFormSection } from "@/components/form/ArtistForm";
import {
    EditorForm,
    FormContent,
    FormLayout,
    FormSection,
    FormSectionTitle,
    FormSidebar,
    FormTab,
} from "@/components/form/EditorLayout";
import { TextArea } from "@/components/form/TextArea";
import { DeleteContentButton } from "@/components/moderation/DeleteContentButton";
import { EntityPicker } from "@/components/picker/EntityPicker";
import { createRepeaterId } from "@/components/repeater/EntityRepeater";
import { SEO } from "@/components/seo/SEO";
import { SubmissionList } from "@/components/submission/SubmissionList";
import { Text } from "@/components/text/Text";
import { Busy } from "@/components/utils/Busy";
import { getFragmentData, graphql } from "@/graphql/generated";
import type { ArtistEditorTargetQuery } from "@/graphql/generated/graphql";
import useAuth from "@/hooks/useAuth";

const artistEditorTargetQuery = graphql(`
    query ArtistEditorTarget($slug: String!) {
        artist(slug: $slug) {
            ...ArtistEditorArtist
            id
            information
            synonyms {
                id
                text
                language
            }
            resourcesV2 {
                ...ResourceFormResource
            }
            imagesV2 {
                id
                link
                facet
            }
            members {
                edges {
                    id
                    alias
                    as
                    notes
                    relevance
                    node {
                        ...ArtistEditorArtist
                    }
                }
            }
        }
    }
`);

const artistEditorSearchQuery = graphql(`
    query ArtistEditorSearch($search: String!) {
        search(search: $search) {
            artists {
                data {
                    ...ArtistEditorArtist
                }
            }
        }
    }
`);

type ArtistTarget = NonNullable<ArtistEditorTargetQuery["artist"]>;
type EditableArtist = ArtistChoice & { id: number };

const editorTabs: Array<{ key: ArtistFormSection | "submissions"; label: string }> = [
    { key: "general", label: "General" },
    { key: "images", label: "Images" },
    { key: "resources", label: "Resources" },
    { key: "members", label: "Members" },
    { key: "submissions", label: "Submissions" },
];

type EditorTab = (typeof editorTabs)[number]["key"];

export async function getServerSideProps() {
    return { props: { contentMaxWidth: 1440 } };
}

function toEditableArtist(artist: ArtistTarget): EditableArtist {
    const choice = toArtistChoice(artist);
    const information = artist.information ?? null;

    return {
        ...choice,
        information,
        original: { name: choice.name, slug: choice.slug, information },
        synonyms: artist.synonyms.map((synonym) => ({
            id: String(synonym.id),
            publishedId: synonym.id,
            text: synonym.text ?? "",
            language: synonym.language ?? "",
        })),
        resources: getFragmentData(resourceFormResource, artist.resourcesV2).map(toResourceFields),
        currentImages: artist.imagesV2.filter((image) => image.facet === "LARGE_COVER"),
        images: [],
        members: [...artist.members.edges]
            .sort((a, b) => a.relevance - b.relevance)
            .map((edge) => {
                const member = toArtistChoice(edge.node);
                const original = {
                    memberId: member.id,
                    alias: edge.alias ?? null,
                    as: edge.as ?? null,
                    notes: edge.notes ?? null,
                    relevance: edge.relevance,
                };

                return { ...original, key: String(edge.id), id: edge.id, member, original };
            }),
        removedMemberIds: [],
        removedResourceIds: [],
        removedSynonymIds: [],
    };
}

export default function ArtistEditPage() {
    const router = useRouter();
    const { me, permissions, isLoading } = useAuth();
    const isModerator = permissions?.isModerator ?? false;
    const canOpenEditor = isModerator || permissions?.canCreateSubmission.allow;
    const slug = typeof router.query.artistSlug === "string" ? router.query.artistSlug : undefined;

    const { data, loading, error } = useQuery(
        artistEditorTargetQuery,
        me && canOpenEditor && slug ? { variables: { slug }, fetchPolicy: "no-cache" } : skipToken,
    );

    let content;
    if (!router.isReady || (!me && isLoading) || loading) {
        content = <Text role="status">Loading form…</Text>;
    } else if (!me) {
        content = <LoginGate />;
    } else if (!canOpenEditor) {
        content = (
            <Text role="alert">
                {permissions?.canCreateSubmission.reason ?? "You do not have permission to create a submission."}
            </Text>
        );
    } else if (error) {
        content = <Text role="alert">{error.message}</Text>;
    } else if (!data?.artist) {
        content = <Text role="alert">Artist not found.</Text>;
    } else {
        const artist = toEditableArtist(data.artist);

        content = <ArtistEditor key={`${artist.id}:${me.id}`} target={artist} isModerator={isModerator} />;
    }

    return (
        <>
            <SEO title="Edit artist" />
            {content}
        </>
    );
}

function ArtistEditor({ target, isModerator }: { target: EditableArtist; isModerator: boolean }) {
    const router = useRouter();
    const client = useApolloClient();
    const progress = useRef<UpsertProgress>(new Map());
    const memberProgress = useRef<UpsertProgress>(new Map());
    const completedDeletes = useRef(new Set<string>());
    const [artist, setArtist] = useState<ArtistChoice>(target);
    const [activeTab, setActiveTab] = useState<EditorTab>("general");
    const [sources, setSources] = useState("");
    const [busy, setBusy] = useState(false);
    const [saved, setSaved] = useState(false);
    const [status, setStatus] = useState<string>();
    const [error, setError] = useState<string>();
    const [submissionLink, setSubmissionLink] = useState<string>();

    async function searchArtists(search: string) {
        const { data } = await client.query({
            query: artistEditorSearchQuery,
            variables: { search },
            fetchPolicy: "no-cache",
        });

        return (data?.search.artists.data ?? []).map(toArtistChoice).filter((choice) => choice.id !== target.id);
    }

    async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();

        if (busy || saved || activeTab === "submissions") {
            return;
        }

        setBusy(true);
        setError(undefined);
        setStatus(undefined);

        try {
            if (!isModerator && !sources.trim()) {
                throw new Error("Enter the sources supporting your submission.");
            }

            const id = await saveArtistEditor(
                client,
                { ...artist, id: target.id },
                target,
                progress.current,
                !isModerator,
                sources,
            );

            if (!isModerator) {
                setSaved(true);
                setStatus(`Submission #${id} sent for review.`);
                setSubmissionLink(`/submissions/${id}`);
                return;
            }

            await applyContentDeletes(
                client,
                [
                    ...(artist.removedResourceIds ?? []).map((id) => ({ kind: "resource" as const, id })),
                    ...(artist.removedSynonymIds ?? []).map((id) => ({ kind: "synonym" as const, id })),
                ],
                completedDeletes.current,
            );

            setSaved(true);
            setStatus("Artist saved.");
            await router.replace(`/artist/${encodeURIComponent(artist.slug.trim() || target.slug)}`);
        } catch (error) {
            const message = error instanceof Error ? error.message : "Unable to save the artist.";

            setError(
                progress.current.size ? `${message} Earlier changes were saved. Retry will reuse their IDs.` : message,
            );
        } finally {
            setBusy(false);
        }
    }

    const activeLabel = editorTabs.find((tab) => tab.key === activeTab)?.label;

    return (
        <EditorForm noValidate onSubmit={(event) => void handleSubmit(event)}>
            <FormLayout>
                <FormSidebar>
                    <Row $wrap style={{ "--gap": "8px", "--justify-content": "flex-end" }}>
                        <Button type="submit" variant="primary" disabled={busy || saved || activeTab === "submissions"}>
                            <Busy isBusy={busy}>Save</Busy>
                        </Button>
                    </Row>
                    {status && <Text role="status">{status}</Text>}
                    {submissionLink && (
                        <Text as={Link} href={submissionLink} link>
                            View submission
                        </Text>
                    )}
                    {error && <Text role="alert">{error}</Text>}
                    <Column style={{ "--gap": "4px" }}>
                        {editorTabs
                            .filter((tab) => tab.key !== "submissions" || isModerator)
                            .map((tab) => (
                                <FormTab
                                    key={tab.key}
                                    type="button"
                                    $active={activeTab === tab.key}
                                    onClick={() => setActiveTab(tab.key)}
                                >
                                    {tab.label}
                                </FormTab>
                            ))}
                    </Column>
                    <DeleteContentButton kind="artist" id={target.id} title={target.name.main} disabled={busy} />
                </FormSidebar>
                <FormContent as="fieldset" disabled={busy || saved} style={{ margin: 0, padding: 0, border: 0 }}>
                    {activeTab === "submissions" ? (
                        <SubmissionList artistId={target.id} />
                    ) : (
                        <>
                            {!isModerator && (
                                <FormSection>
                                    <FormSectionTitle as="label" htmlFor="artist-submission-sources">
                                        Sources
                                    </FormSectionTitle>
                                    <TextArea
                                        id="artist-submission-sources"
                                        value={sources}
                                        onChange={(event) => setSources(event.target.value)}
                                        placeholder="Links or references supporting your submission"
                                        rows={4}
                                        required
                                    />
                                </FormSection>
                            )}
                            <FormSection>
                                {activeTab === "general" && <FormSectionTitle>{activeLabel}</FormSectionTitle>}
                                <ArtistForm
                                    value={artist}
                                    setValue={setArtist}
                                    section={activeTab}
                                    withSynonyms
                                    canRemovePublished={isModerator}
                                    canRemovePublishedMembers={isModerator}
                                    renderMemberPicker={(member, select) => (
                                        <EntityPicker<ArtistChoice>
                                            label="Member"
                                            required
                                            value={member}
                                            onChange={select}
                                            search={searchArtists}
                                            describe={(item) => item.name.main}
                                            renderCard={(item) => (
                                                <ArtistSummaryCard artist={item} linkToArtist={item.id !== undefined} />
                                            )}
                                            getKey={(item) => item.id ?? item.localId!}
                                            initialValue={() => ({
                                                localId: createRepeaterId(),
                                                name: { main: "", native: null },
                                                slug: "",
                                                resources: [],
                                            })}
                                            isValid={(item) =>
                                                Boolean(
                                                    item.name.main.trim() &&
                                                        item.slug.trim() &&
                                                        (item.id !== undefined || item.name.native?.trim()),
                                                )
                                            }
                                            saveNew={
                                                isModerator
                                                    ? (draft) =>
                                                          savePublishedArtist(client, draft, memberProgress.current)
                                                    : undefined
                                            }
                                            renderFields={(item, update) => (
                                                <ArtistForm value={item} setValue={update} withImages={false} />
                                            )}
                                        />
                                    )}
                                />
                            </FormSection>
                        </>
                    )}
                </FormContent>
            </FormLayout>
        </EditorForm>
    );
}
