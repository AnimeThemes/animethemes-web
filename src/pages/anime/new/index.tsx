import { type SubmitEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/router";

import { skipToken, useApolloClient, useQuery } from "@apollo/client/react";

import { LoginGate } from "@/components/auth/LoginGate";
import { Column, Row } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { StudioSummaryCard } from "@/components/card/StudioSummaryCard";
import { SummaryCard } from "@/components/card/SummaryCard";
import { applyContentDeletes, type ContentDeletion } from "@/components/form/animeDeletes";
import { resourceFormResource, toAnimeTarget, toResourceFields } from "@/components/form/animeEditorData";
import { AnimeForm, type AnimeFormFields } from "@/components/form/AnimeForm";
import {
    type AnimeDraft,
    type AnimeTarget,
    applyAnimeUpserts,
    buildAnimeUpserts,
    type ContentUpsert,
    type EditableEntity,
    type UpsertProgress,
} from "@/components/form/animeUpserts";
import {
    EditorForm,
    FormContent,
    FormLayout,
    FormSection,
    FormSectionTitle,
    FormSidebar,
    FormTab,
} from "@/components/form/EditorLayout";
import { ImageUploadField, type ImageUploadFields } from "@/components/form/ImageUploadField";
import { ResourceForm, type ResourceFormFields } from "@/components/form/ResourceForm";
import { SeriesForm, type SeriesFormFields } from "@/components/form/SeriesForm";
import { StudioForm, type StudioFormFields } from "@/components/form/StudioForm";
import { SynonymsForm, type SynonymsFormFields } from "@/components/form/SynonymsForm";
import { TextArea } from "@/components/form/TextArea";
import type { ThemeFields } from "@/components/form/ThemeForm";
import { ThemesForm } from "@/components/form/ThemesForm";
import { DeleteContentButton } from "@/components/moderation/DeleteContentButton";
import { createRepeaterId, EntityRepeater, type EntityRepeaterItem } from "@/components/repeater/EntityRepeater";
import { Repeater } from "@/components/repeater/Repeater";
import { SubmissionList } from "@/components/submission/SubmissionList";
import { Text } from "@/components/text/Text";
import { Busy } from "@/components/utils/Busy";
import { getFragmentData, graphql } from "@/graphql/generated";
import useAuth from "@/hooks/useAuth";

export type SeriesFormItem = EditableEntity<SeriesFormFields>;
export type StudioFormItem = EditableEntity<StudioFormFields>;

export function getStaticProps() {
    return { props: { contentMaxWidth: 1440 } };
}

const tabs = ["General", "Images", "Themes", "Resources", "Series", "Studios", "Submissions"] as const;

type FormTabType = (typeof tabs)[number];

// Keep the old helper export for existing consumers, but generate real UUIDs.
export function createLocalKey(): string {
    return createRepeaterId();
}

const animeTargetQuery = graphql(`
    query AnimePublicationTarget($slug: String!) {
        anime(slug: $slug) {
            id
            title {
                romaji
                english
                native
            }
            slug
            year
            season
            format
            synopsis
            modNotes
            synonyms {
                id
                language
                text
            }
            imagesV2 {
                id
                link
                facet
            }
            resourcesV2 {
                ...ResourceFormResource
            }
            series {
                edges {
                    id
                    node {
                        id
                        slug
                        title {
                            romaji
                        }
                    }
                }
            }
            studios {
                edges {
                    id
                    node {
                        ...StudioSummaryCardStudio
                        id
                        slug
                        name
                    }
                }
            }
            themes {
                id
                type
                sequence
                slug
                staff {
                    id
                    role
                    alias
                    relevance
                    artist {
                        ...ArtistEditorArtist
                    }
                }
                group {
                    id
                    name
                    slug
                }
                song {
                    ...SongSummaryCardSong
                    id
                    title {
                        romaji
                        native
                    }
                    resourcesV2 {
                        ...ResourceFormResource
                    }
                    staff {
                        id
                        relevance
                        alias
                        as
                        memberAlias
                        memberAs
                        role
                        artist {
                            ...ArtistEditorArtist
                        }
                        member {
                            ...ArtistEditorArtist
                        }
                    }
                }
                entries {
                    id
                    version
                    episodes
                    notes
                    spoiler
                    nsfw
                    resources {
                        ...ResourceFormResource
                    }
                }
            }
        }
    }
`);

const searchSeriesQuery = graphql(`
    query SearchSeriesForMutation($search: String!) {
        search(search: $search) {
            series {
                data {
                    id
                    title {
                        romaji
                    }
                    slug
                }
            }
        }
    }
`);

const searchStudioQuery = graphql(`
    query SearchStudioForMutation($search: String!) {
        search(search: $search) {
            studios {
                data {
                    id
                    name
                    slug
                    ...StudioSummaryCardStudio
                }
            }
        }
    }
`);

const studioResourcesQuery = graphql(`
    query StudioEditorResources($slug: String!) {
        studio(slug: $slug) {
            id
            resourcesV2 {
                ...ResourceFormResource
            }
            imagesV2 {
                id
                link
                facet
            }
        }
    }
`);

export default function NewAnimePage() {
    return <AnimeEditorPage />;
}

export function AnimeEditorPage({ slug }: { slug?: string }) {
    const router = useRouter();

    const { me, permissions, isLoading: isAuthLoading } = useAuth();
    const canManagePublishedEntities = permissions?.isModerator ?? false;
    const canOpenEditor = canManagePublishedEntities || permissions?.canCreateSubmission.allow;

    const { data, loading, error } = useQuery(
        animeTargetQuery,
        me && canOpenEditor && slug ? { variables: { slug }, fetchPolicy: "no-cache" } : skipToken,
    );

    if (!router.isReady || (!me && isAuthLoading) || loading) {
        return <Text role="status">Loading form…</Text>;
    }

    if (!me) {
        return <LoginGate />;
    }

    if (!canOpenEditor) {
        return (
            <Text role="alert">
                {permissions?.canCreateSubmission.reason ?? "You do not have permission to create a submission."}
            </Text>
        );
    }

    if (error) {
        return <Text role="alert">{error.message}</Text>;
    }

    if (!slug) {
        return <AnimeEditor key={`new:${me.id}`} canManagePublishedEntities={canManagePublishedEntities} />;
    }

    if (!data?.anime) {
        return <Text role="alert">Anime not found.</Text>;
    }

    return (
        <AnimeEditor
            key={`${data.anime.id}:${me.id}`}
            target={toAnimeTarget(data.anime)}
            canManagePublishedEntities={canManagePublishedEntities}
        />
    );
}

interface AnimeEditorProps {
    target?: AnimeTarget;
    canManagePublishedEntities: boolean;
}

function useUnsavedChanges() {
    const { events } = useRouter();
    const savedRef = useRef(false);

    useEffect(() => {
        const currentUrl = new URL(window.location.href);
        const historyState = window.history.state;
        const message = "Unsaved changes. Leave this page?";
        const cancelled = Object.assign(new Error(message), { cancelled: true });

        function warnBeforeUnload(event: BeforeUnloadEvent) {
            if (!savedRef.current) {
                event.preventDefault();
                event.returnValue = true;
            }
        }

        function confirmNavigation(href: string, options: { shallow: boolean }) {
            const next = new URL(href, currentUrl);

            if (savedRef.current || (next.pathname === currentUrl.pathname && next.search === currentUrl.search)) {
                return;
            }
            if (window.confirm(message)) {
                return;
            }
            if (window.location.pathname !== currentUrl.pathname || window.location.search !== currentUrl.search) {
                // Back and Forward update the address before Next starts routing.
                window.history.pushState(historyState, "", currentUrl.href);
            }

            events.emit("routeChangeError", cancelled, href, options);
            throw cancelled;
        }

        function ignoreCancelledNavigation(event: PromiseRejectionEvent) {
            if (event.reason === cancelled) {
                event.preventDefault();
                event.stopImmediatePropagation();
            }
        }

        events.on("routeChangeStart", confirmNavigation);
        window.addEventListener("beforeunload", warnBeforeUnload);
        window.addEventListener("unhandledrejection", ignoreCancelledNavigation, true);

        return () => {
            events.off("routeChangeStart", confirmNavigation);
            window.removeEventListener("beforeunload", warnBeforeUnload);
            window.removeEventListener("unhandledrejection", ignoreCancelledNavigation, true);
        };
    }, [events]);

    return () => {
        savedRef.current = true;
    };
}

function AnimeEditor({ target: loadedTarget, canManagePublishedEntities }: AnimeEditorProps) {
    const [target] = useState(loadedTarget);
    const router = useRouter();
    const client = useApolloClient();
    const progress = useRef<UpsertProgress>(new Map());
    const completedDeletes = useRef(new Set<string>());
    const publishing = useRef(false);
    const [busy, setBusy] = useState(false);
    const [published, setPublished] = useState(false);
    const [validationRequest, setValidationRequest] = useState<{
        field: HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement;
    }>();
    const [error, setError] = useState<string>();
    const [status, setStatus] = useState<string>();
    const [savedDestination, setSavedDestination] = useState<string>();
    const [submissionSources, setSubmissionSources] = useState("");
    const [submissionSteps, setSubmissionSteps] = useState<Array<ContentUpsert>>();
    const [deletions, setDeletions] = useState<Array<ContentDeletion>>([]);
    const [themes, setThemes] = useState<Array<ThemeFields>>(target?.draft.themes ?? []);
    const [activeTab, setActiveTab] = useState<FormTabType>("General");

    const [animeFields, setAnimeFields] = useState<AnimeFormFields>(
        target?.draft.anime ?? {
            title: {
                romaji: "",
                english: "",
                native: "",
            },
            slug: "",
            season: null,
            year: null,
            format: null,
            synopsis: "",
        },
    );

    const [synonyms, setSynonyms] = useState<Array<SynonymsFormFields>>(target?.draft.synonyms ?? []);
    const [resources, setResources] = useState<Array<ResourceFormFields>>(target?.draft.resources ?? []);
    const [series, setSeries] = useState<Array<EntityRepeaterItem<SeriesFormItem>>>(target?.draft.series ?? []);
    const [studios, setStudios] = useState<Array<EntityRepeaterItem<StudioFormItem>>>(target?.draft.studios ?? []);
    const [images, setImages] = useState<Array<ImageUploadFields>>([]);

    useEffect(() => {
        validationRequest?.field.reportValidity();
    }, [validationRequest]);

    const searchSeries = async (search: string): Promise<Array<SeriesFormItem>> => {
        const { data } = await client.query({
            query: searchSeriesQuery,
            variables: {
                search: search.trim(),
            },
            fetchPolicy: "network-only",
        });

        return (data?.search?.series?.data ?? []).flatMap((item) => (item ? [{ ...item, original: item }] : []));
    };

    const searchStudios = async (search: string): Promise<Array<StudioFormItem>> => {
        const { data } = await client.query({
            query: searchStudioQuery,
            variables: {
                search: search.trim(),
            },
            fetchPolicy: "network-only",
        });

        return (data?.search?.studios?.data ?? []).flatMap((item) => (item ? [{ ...item, original: item }] : []));
    };

    async function loadStudioResources(studio: StudioFormItem): Promise<StudioFormItem> {
        if (studio.id === undefined || studio.resources !== undefined) {
            return studio;
        }

        const { data } = await client.query({
            query: studioResourcesQuery,
            variables: { slug: studio.original?.slug ?? studio.slug },
            fetchPolicy: "no-cache",
        });

        if (data?.studio?.id !== studio.id) {
            throw new Error("Studio not found.");
        }

        return {
            ...studio,
            resources: getFragmentData(resourceFormResource, data.studio.resourcesV2).map(toResourceFields),
            currentImages: data.studio.imagesV2.filter((image) => image.facet === "LARGE_COVER"),
        };
    }

    const draft: AnimeDraft = { anime: animeFields, themes, synonyms, resources, series, studios, images };
    const pendingDeletes: Array<ContentDeletion> = [
        ...deletions,
        ...studios.flatMap(({ entity }) =>
            (entity.removedResourceIds ?? []).map((id) => ({ kind: "resource" as const, id })),
        ),
        ...themes.flatMap((theme) =>
            [
                ...(theme.song?.removedResourceIds ?? []),
                ...theme.entries.flatMap((entry) => entry.removedResourceIds ?? []),
            ].map((id) => ({ kind: "resource" as const, id })),
        ),
    ];
    const markSaved = useUnsavedChanges();

    function queueDelete(kind: ContentDeletion["kind"], publishedId: number | undefined, upsertKey: string) {
        if (!canManagePublishedEntities) {
            return;
        }

        const id = publishedId ?? progress.current.get(upsertKey)?.id;

        if (id === undefined) {
            return;
        }

        setDeletions((current) =>
            current.some((item) => item.kind === kind && item.id === id) ? current : [...current, { kind, id }],
        );
    }

    function restorePublishedLink<TEntity extends { id?: number }>(
        kind: "animeSeries" | "animeStudio",
        entity: TEntity,
        original: Array<EntityRepeaterItem<TEntity>> | undefined,
    ) {
        if (!canManagePublishedEntities || entity.id === undefined) {
            return;
        }

        const row = original?.find((item) => item.entity.id === entity.id);
        const linkId = row?.linkId;

        if (linkId === undefined || completedDeletes.current.has(`${kind}:${linkId}`)) {
            return;
        }
        if (!deletions.some((item) => item.kind === kind && item.id === linkId)) {
            return;
        }

        setDeletions((current) => current.filter((item) => item.kind !== kind || item.id !== linkId));
        return row;
    }

    async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();

        if (publishing.current || published || activeTab === "Submissions") {
            return;
        }

        setError(undefined);
        setStatus(undefined);

        const invalidField = event.currentTarget.querySelector<
            HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
        >("input:invalid, select:invalid, textarea:invalid");

        if (invalidField && !submissionSteps) {
            const editorTab = invalidField.closest<HTMLElement>("[data-form-tab]")?.dataset.formTab;
            const tab = tabs.find((candidate) => candidate === editorTab);
            const panel = invalidField.closest<HTMLElement>('[role="tabpanel"]');
            const triggerId = panel?.hidden ? panel.getAttribute("aria-labelledby") : null;

            // Reveal hidden controls before the browser focuses the invalid field.
            if (tab) {
                setActiveTab(tab);
            }
            if (triggerId) {
                document.getElementById(triggerId)?.click();
            }

            setValidationRequest({ field: invalidField });
            return;
        }

        publishing.current = true;
        setBusy(true);
        let steps = submissionSteps;

        try {
            if (!canManagePublishedEntities && pendingDeletes.length) {
                throw new Error("Only moderators can remove published records or links.");
            }

            steps ??= buildAnimeUpserts(draft, target, !canManagePublishedEntities, submissionSources);
            const result = await applyAnimeUpserts(client, steps, progress.current, !canManagePublishedEntities);

            if (canManagePublishedEntities) {
                await applyContentDeletes(client, pendingDeletes, completedDeletes.current);
            }
            markSaved();
            setPublished(true);

            if (result.isSubmission) {
                setStatus(`Submission #${result.id} sent for review.`);
                setSavedDestination(`/submissions/${result.id}`);
                return;
            }

            setStatus("Anime saved.");
            const slug = draft.anime.slug.trim();
            const destination = slug ? `/anime/${encodeURIComponent(slug)}` : "/";
            void router
                .replace(destination)
                .then((navigated) => {
                    if (!navigated) {
                        setSavedDestination(destination);
                    }
                })
                .catch(() => setSavedDestination(destination));
        } catch (error) {
            const message = error instanceof Error ? error.message : "Unable to save the anime.";
            const submissionId = !canManagePublishedEntities ? progress.current.get("anime")?.id : undefined;

            if (submissionId !== undefined && steps) {
                setSubmissionSteps(steps);
                setError(`${message} Submission #${submissionId} is incomplete. Retry to continue sending it.`);
                return;
            }

            setError(
                progress.current.size ? `${message} Earlier changes were saved. Retry will reuse their IDs.` : message,
            );
        } finally {
            publishing.current = false;
            setBusy(false);
        }
    }

    return (
        <>
            <EditorForm noValidate onSubmit={(event) => void handleSubmit(event)}>
                <FormLayout>
                    <FormSidebar>
                        <Row $wrap style={{ "--gap": "8px", "--justify-content": "flex-end" }}>
                            <Button
                                type="submit"
                                variant="primary"
                                disabled={busy || published || activeTab === "Submissions"}
                            >
                                <Busy isBusy={busy}>Save</Busy>
                            </Button>
                        </Row>
                        {status && <Text role="status">{status}</Text>}
                        {savedDestination && (
                            <Text as={Link} href={savedDestination} link>
                                {savedDestination.startsWith("/submissions/")
                                    ? "View submission"
                                    : savedDestination === "/"
                                      ? "Go to homepage"
                                      : "Go to anime"}
                            </Text>
                        )}
                        {error && <Text role="alert">{error}</Text>}
                        {canManagePublishedEntities && !published && pendingDeletes.length > 0 && (
                            <Text role="status">Removals pending on save: {pendingDeletes.length}</Text>
                        )}
                        <Column style={{ "--gap": "4px" }}>
                            {tabs
                                .filter((tab) => tab !== "Submissions" || (canManagePublishedEntities && target))
                                .map((tab) => (
                                    <FormTab
                                        key={tab}
                                        type="button"
                                        $active={activeTab === tab}
                                        onClick={() => setActiveTab(tab)}
                                    >
                                        {tab}
                                    </FormTab>
                                ))}
                        </Column>
                        {target && (
                            <DeleteContentButton
                                kind="anime"
                                id={target.id}
                                title={target.draft.anime.title.romaji}
                                disabled={busy}
                                onDeleted={markSaved}
                            />
                        )}
                    </FormSidebar>
                    <FormContent
                        as="fieldset"
                        disabled={busy || published || !!submissionSteps}
                        style={{ margin: 0, padding: 0, border: 0 }}
                    >
                        {!canManagePublishedEntities && (
                            <FormSection>
                                <FormSectionTitle as="label" htmlFor="submission-sources">
                                    Sources
                                </FormSectionTitle>
                                <TextArea
                                    id="submission-sources"
                                    value={submissionSources}
                                    onChange={(event) => setSubmissionSources(event.target.value)}
                                    placeholder="Links or references supporting your submission"
                                    rows={4}
                                    required={true}
                                />
                            </FormSection>
                        )}
                        <div data-form-tab="General" hidden={activeTab !== "General"}>
                            <FormContent>
                                <FormSection>
                                    <FormSectionTitle>Anime</FormSectionTitle>
                                    <AnimeForm
                                        value={animeFields}
                                        setValue={setAnimeFields}
                                        withModNotes={canManagePublishedEntities}
                                    />
                                </FormSection>
                                <FormSection>
                                    <Repeater<SynonymsFormFields>
                                        header={<FormSectionTitle>Synonyms</FormSectionTitle>}
                                        value={synonyms}
                                        canRemove={(item) =>
                                            canManagePublishedEntities || item.publishedId === undefined
                                        }
                                        onRemove={(item) =>
                                            queueDelete("synonym", item.publishedId, `synonym:${item.id}`)
                                        }
                                        onChange={setSynonyms}
                                        getKey={(item) => item.id}
                                        createItem={() => ({
                                            id: createLocalKey(),
                                            language: "",
                                            text: "",
                                        })}
                                        addLabel="Add Synonym"
                                        removeLabel="Delete Synonym"
                                        renderItem={(item, update) => <SynonymsForm value={item} setValue={update} />}
                                    />
                                </FormSection>
                            </FormContent>
                        </div>
                        {activeTab === "Images" && (
                            <FormSection>
                                <FormSectionTitle>Images</FormSectionTitle>
                                <ImageUploadField
                                    label="Cover image"
                                    size="large"
                                    current={target ? target.images : undefined}
                                    value={images}
                                    onChange={setImages}
                                    onError={setError}
                                />
                            </FormSection>
                        )}
                        {activeTab === "Themes" && (
                            <div data-form-tab="Themes">
                                <ThemesForm
                                    value={themes}
                                    onChange={setThemes}
                                    canManagePublishedEntities={canManagePublishedEntities}
                                    deletedSongIds={deletions
                                        .filter((item) => item.kind === "song")
                                        .map((item) => item.id)}
                                    deletedStaffIds={deletions
                                        .filter((item) => item.kind === "songStaff")
                                        .map((item) => item.id)}
                                    onDelete={queueDelete}
                                />
                            </div>
                        )}
                        {activeTab === "Resources" && (
                            <FormSection>
                                <Repeater<ResourceFormFields>
                                    header={<FormSectionTitle>Resources</FormSectionTitle>}
                                    value={resources}
                                    canRemove={(item) => canManagePublishedEntities || item.publishedId === undefined}
                                    onRemove={(item) =>
                                        queueDelete("resource", item.publishedId, `resource:${item.id}`)
                                    }
                                    onChange={setResources}
                                    getKey={(item) => item.id}
                                    createItem={() => ({
                                        id: createLocalKey(),
                                        site: null,
                                        link: "",
                                        external_id: null,
                                        as: "",
                                    })}
                                    addLabel="Add Resource"
                                    removeLabel="Delete Resource"
                                    renderItem={(item, update) => <ResourceForm value={item} setValue={update} />}
                                />
                            </FormSection>
                        )}
                        {activeTab === "Series" && (
                            <FormSection>
                                <EntityRepeater<SeriesFormItem, SeriesFormFields>
                                    header={<FormSectionTitle>Series</FormSectionTitle>}
                                    entityLabel="Series"
                                    value={series}
                                    onChange={setSeries}
                                    canDetachPublished={canManagePublishedEntities}
                                    canEditPublished={canManagePublishedEntities}
                                    onDetach={(item) =>
                                        queueDelete("animeSeries", item.linkId, `anime-series:${item.id}`)
                                    }
                                    restoreLink={(entity) =>
                                        restorePublishedLink("animeSeries", entity, target?.draft.series)
                                    }
                                    search={searchSeries}
                                    getResultKey={(item) => item.id ?? item.slug}
                                    getResultLabel={(item) => item.title.romaji}
                                    renderResult={(item) => (
                                        <SummaryCard
                                            title={item.title.romaji}
                                            description={item.slug}
                                            to={`/series/${item.slug}`}
                                        />
                                    )}
                                    renderSaved={(item) => (
                                        <SummaryCard
                                            title={item.title.romaji}
                                            description={item.slug}
                                            to={`/series/${item.slug}`}
                                        />
                                    )}
                                    initialDraft={() => ({
                                        title: {
                                            romaji: "",
                                        },
                                        slug: "",
                                    })}
                                    isDraftValid={(draft) => Boolean(draft.title.romaji.trim() && draft.slug.trim())}
                                    renderFields={(draft, setDraft) => <SeriesForm value={draft} setValue={setDraft} />}
                                    onSave={async (draft, id) => ({ ...draft, id, dirty: true })}
                                />
                            </FormSection>
                        )}
                        {activeTab === "Studios" && (
                            <FormSection>
                                <EntityRepeater<StudioFormItem, StudioFormFields>
                                    header={<FormSectionTitle>Studios</FormSectionTitle>}
                                    entityLabel="Studio"
                                    value={studios}
                                    onChange={setStudios}
                                    canDetachPublished={canManagePublishedEntities}
                                    canEditPublished={canManagePublishedEntities}
                                    onDetach={(item) =>
                                        queueDelete("animeStudio", item.linkId, `anime-studio:${item.id}`)
                                    }
                                    restoreLink={(entity) =>
                                        restorePublishedLink("animeStudio", entity, target?.draft.studios)
                                    }
                                    search={searchStudios}
                                    loadEditDraft={loadStudioResources}
                                    getResultKey={(item) => item.id ?? item.slug}
                                    getResultLabel={(item) => item.name}
                                    renderResult={(item) => <StudioSummaryCard studio={item} />}
                                    renderSaved={(item) => (
                                        <StudioSummaryCard studio={item} linkToStudio={item.id !== undefined} />
                                    )}
                                    initialDraft={() => ({
                                        name: "",
                                        slug: "",
                                        resources: [],
                                    })}
                                    isDraftValid={(draft) => Boolean(draft.name.trim() && draft.slug.trim())}
                                    renderFields={(draft, setDraft) => (
                                        <StudioForm
                                            value={draft}
                                            setValue={setDraft}
                                            withResources
                                            withImages
                                            canDeletePublishedResources={canManagePublishedEntities}
                                        />
                                    )}
                                    onSave={async (draft, id) => ({ ...draft, id, dirty: true })}
                                />
                            </FormSection>
                        )}
                        {activeTab === "Submissions" && canManagePublishedEntities && target && (
                            <SubmissionList animeId={target.id} />
                        )}
                    </FormContent>
                </FormLayout>
            </EditorForm>
        </>
    );
}
