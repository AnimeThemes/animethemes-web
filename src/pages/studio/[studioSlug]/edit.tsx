import { type SubmitEvent, useRef, useState } from "react";
import { useRouter } from "next/router";

import { skipToken, useApolloClient, useQuery } from "@apollo/client/react";

import { ModeratorGate } from "@/components/auth/ModeratorGate";
import { Column, Row } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { resourceFormResource, toResourceFields } from "@/components/form/animeEditorData";
import { addedAnimeIds, type AnimeLink, AnimeLinksEditor } from "@/components/form/AnimeLinksEditor";
import { saveStudioEditor, type UpsertProgress } from "@/components/form/animeUpserts";
import {
    EditorForm,
    FormContent,
    FormLayout,
    FormSection,
    FormSectionTitle,
    FormSidebar,
    FormTab,
} from "@/components/form/EditorLayout";
import { StudioForm, type StudioFormFields } from "@/components/form/StudioForm";
import { DeleteContentButton } from "@/components/moderation/DeleteContentButton";
import { SEO } from "@/components/seo/SEO";
import { Text } from "@/components/text/Text";
import { Busy } from "@/components/utils/Busy";
import { getFragmentData, graphql } from "@/graphql/generated";
import type { StudioEditorTargetQuery } from "@/graphql/generated/graphql";
import useAuth from "@/hooks/useAuth";

const studioEditorTargetQuery = graphql(`
    query StudioEditorTarget($slug: String!) {
        studio(slug: $slug) {
            ...StudioSummaryCardStudio
            id
            slug
            name
            resourcesV2 {
                ...ResourceFormResource
            }
            imagesV2 {
                id
                link
                facet
            }
            anime {
                edges {
                    id
                    node {
                        ...AnimeSummaryCardAnime
                        id
                        slug
                        title {
                            romaji
                        }
                    }
                }
            }
        }
    }
`);

type StudioTarget = NonNullable<StudioEditorTargetQuery["studio"]>;

const editorTabs = [
    { key: "general", label: "General" },
    { key: "images", label: "Images" },
    { key: "resources", label: "Resources" },
    { key: "anime", label: "Anime" },
] as const;

export async function getServerSideProps() {
    return { props: { contentMaxWidth: 1440 } };
}

export default function StudioEditPage() {
    const router = useRouter();
    const { permissions } = useAuth();
    const slug = typeof router.query.studioSlug === "string" ? router.query.studioSlug : undefined;
    const { data, loading, error } = useQuery(
        studioEditorTargetQuery,
        permissions?.isModerator && slug ? { variables: { slug }, fetchPolicy: "no-cache" } : skipToken,
    );

    let content;
    if (loading || !router.isReady) {
        content = <Text role="status">Loading form…</Text>;
    } else if (error) {
        content = <Text role="alert">{error.message}</Text>;
    } else if (!data?.studio) {
        content = <Text role="alert">Studio not found.</Text>;
    } else {
        content = <StudioEditor key={data.studio.id} target={data.studio} />;
    }

    return (
        <>
            <SEO title="Edit studio" />
            <ModeratorGate>{content}</ModeratorGate>
        </>
    );
}

function StudioEditor({ target }: { target: StudioTarget }) {
    const router = useRouter();
    const client = useApolloClient();
    const progress = useRef<UpsertProgress>(new Map());
    const completedDeletes = useRef(new Set<string>());
    const [original] = useState<StudioFormFields>(() => ({
        ...target,
        resources: getFragmentData(resourceFormResource, target.resourcesV2).map(toResourceFields),
        currentImages: target.imagesV2.filter((image) => image.facet === "LARGE_COVER"),
        images: [],
        removedResourceIds: [],
    }));
    const [studio, setStudio] = useState<StudioFormFields>(original);
    const [links, setLinks] = useState<Array<AnimeLink>>(() =>
        target.anime.edges.map((edge) => ({ key: String(edge.id), linkId: edge.id, anime: edge.node })),
    );
    const [removedLinkIds, setRemovedLinkIds] = useState<Array<number>>([]);
    const [activeTab, setActiveTab] = useState<(typeof editorTabs)[number]["key"]>("general");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string>();

    async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();

        if (busy) {
            return;
        }

        setBusy(true);
        setError(undefined);
        try {
            await saveStudioEditor(
                client,
                { ...studio, id: target.id },
                original,
                { addedAnimeIds: addedAnimeIds(links), removedLinkIds },
                progress.current,
                completedDeletes.current,
            );
            await router.replace(`/studio/${encodeURIComponent(studio.slug.trim() || target.slug)}`);
        } catch (error) {
            setError(error instanceof Error ? error.message : "Unable to save the studio.");
        } finally {
            setBusy(false);
        }
    }

    return (
        <EditorForm onSubmit={(event) => void handleSubmit(event)}>
            <FormLayout>
                <FormSidebar>
                    <Row $wrap style={{ "--gap": "8px", "--justify-content": "flex-end" }}>
                        <Button type="submit" variant="primary" disabled={busy}>
                            <Busy isBusy={busy}>Save</Busy>
                        </Button>
                    </Row>
                    {error && <Text role="alert">{error}</Text>}
                    <Column style={{ "--gap": "4px" }}>
                        {editorTabs.map((tab) => (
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
                    <DeleteContentButton kind="studio" id={target.id} title={target.name} disabled={busy} />
                </FormSidebar>
                <FormContent as="fieldset" disabled={busy} style={{ margin: 0, padding: 0, border: 0 }}>
                    {activeTab !== "anime" && (
                        <FormSection>
                            {activeTab === "general" && <FormSectionTitle>General</FormSectionTitle>}
                            <StudioForm
                                value={studio}
                                setValue={setStudio}
                                section={activeTab}
                                withResources
                                withImages
                                canDeletePublishedResources
                            />
                        </FormSection>
                    )}
                    {activeTab === "anime" && (
                        <FormSection>
                            <AnimeLinksEditor
                                value={links}
                                onChange={setLinks}
                                onRemoveLink={(linkId) => setRemovedLinkIds((previous) => [...previous, linkId])}
                            />
                        </FormSection>
                    )}
                </FormContent>
            </FormLayout>
        </EditorForm>
    );
}
