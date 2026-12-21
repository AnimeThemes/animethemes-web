import { type SubmitEvent, useRef, useState } from "react";
import { useRouter } from "next/router";

import { skipToken, useApolloClient, useQuery } from "@apollo/client/react";

import { ModeratorGate } from "@/components/auth/ModeratorGate";
import { Column, Row } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { addedAnimeIds, type AnimeLink, AnimeLinksEditor } from "@/components/form/AnimeLinksEditor";
import { saveSeriesEditor, type UpsertProgress } from "@/components/form/animeUpserts";
import {
    EditorForm,
    FormContent,
    FormLayout,
    FormSection,
    FormSectionTitle,
    FormSidebar,
    FormTab,
} from "@/components/form/EditorLayout";
import { SeriesForm, type SeriesFormFields } from "@/components/form/SeriesForm";
import { DeleteContentButton } from "@/components/moderation/DeleteContentButton";
import { SEO } from "@/components/seo/SEO";
import { Text } from "@/components/text/Text";
import { Busy } from "@/components/utils/Busy";
import { graphql } from "@/graphql/generated";
import type { SeriesEditorTargetQuery } from "@/graphql/generated/graphql";
import useAuth from "@/hooks/useAuth";

const seriesEditorTargetQuery = graphql(`
    query SeriesEditorTarget($slug: String!) {
        series(slug: $slug) {
            id
            slug
            title {
                romaji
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

type SeriesTarget = NonNullable<SeriesEditorTargetQuery["series"]>;

const editorTabs = [
    { key: "general", label: "General" },
    { key: "anime", label: "Anime" },
] as const;

export async function getServerSideProps() {
    return { props: { contentMaxWidth: 1440 } };
}

export default function SeriesEditPage() {
    const router = useRouter();
    const { permissions } = useAuth();
    const slug = typeof router.query.seriesSlug === "string" ? router.query.seriesSlug : undefined;
    const { data, loading, error } = useQuery(
        seriesEditorTargetQuery,
        permissions?.isModerator && slug ? { variables: { slug }, fetchPolicy: "no-cache" } : skipToken,
    );

    let content;
    if (loading || !router.isReady) {
        content = <Text role="status">Loading form…</Text>;
    } else if (error) {
        content = <Text role="alert">{error.message}</Text>;
    } else if (!data?.series) {
        content = <Text role="alert">Series not found.</Text>;
    } else {
        content = <SeriesEditor key={data.series.id} target={data.series} />;
    }

    return (
        <>
            <SEO title="Edit series" />
            <ModeratorGate>{content}</ModeratorGate>
        </>
    );
}

function SeriesEditor({ target }: { target: SeriesTarget }) {
    const router = useRouter();
    const client = useApolloClient();
    const progress = useRef<UpsertProgress>(new Map());
    const completedDeletes = useRef(new Set<string>());
    const [original] = useState<SeriesFormFields>({ title: { romaji: target.title.romaji }, slug: target.slug });
    const [series, setSeries] = useState<SeriesFormFields>(original);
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
            await saveSeriesEditor(
                client,
                { ...series, id: target.id },
                original,
                { addedAnimeIds: addedAnimeIds(links), removedLinkIds },
                progress.current,
                completedDeletes.current,
            );
            await router.replace(`/series/${encodeURIComponent(series.slug.trim() || target.slug)}`);
        } catch (error) {
            setError(error instanceof Error ? error.message : "Unable to save the series.");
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
                    <DeleteContentButton kind="series" id={target.id} title={target.title.romaji} disabled={busy} />
                </FormSidebar>
                <FormContent as="fieldset" disabled={busy} style={{ margin: 0, padding: 0, border: 0 }}>
                    {activeTab === "general" && (
                        <FormSection>
                            <FormSectionTitle>General</FormSectionTitle>
                            <SeriesForm value={series} setValue={setSeries} />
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
