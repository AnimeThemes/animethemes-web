import { type SubmitEvent, useEffect, useRef, useState } from "react";
import { useRouter } from "next/router";

import { skipToken, useQuery } from "@apollo/client/react";

import { LoginGate } from "@/components/auth/LoginGate";
import { DeleteContentButton } from "@/components/button/DeleteContentButton";
import { Card } from "@/components/card/Card";
import { StudioSummaryCard } from "@/components/card/StudioSummaryCard";
import { SummaryCard } from "@/components/card/SummaryCard";
import { SubmissionSources } from "@/components/editor/SubmissionSources";
import { AnimeForm, type AnimeFormFields } from "@/components/form/AnimeForm";
import { toArtistChoice } from "@/components/form/ArtistForm";
import { BackfillAnimeForm } from "@/components/form/BackfillAnimeForm";
import { ImageUploadField, type ImageUploadFields } from "@/components/form/ImageUploadField";
import { type ResourceFormFields, toResourceFormFields } from "@/components/form/ResourceForm";
import { SeriesForm, type SeriesFormFields } from "@/components/form/SeriesForm";
import { toSongChoice } from "@/components/form/SongForm";
import { StudioForm, type StudioFormFields, toStudioDetails } from "@/components/form/StudioForm";
import type { SynonymsFormFields } from "@/components/form/SynonymsForm";
import type { ThemeFields } from "@/components/form/ThemeForm";
import { ThemesForm } from "@/components/form/ThemesForm";
import { EditorLayout, FormSection, FormSectionTitle, FormTabPanel } from "@/components/layout/EditorLayout";
import { EntityRepeater, type EntityRepeaterItem } from "@/components/repeater/EntityRepeater";
import { ResourcesRepeater } from "@/components/repeater/ResourcesRepeater";
import { SynonymsRepeater } from "@/components/repeater/SynonymsRepeater";
import { SubmissionList } from "@/components/submission/SubmissionList";
import { Text } from "@/components/text/Text";
import { Toast } from "@/components/toast/Toast";
import { useToasts } from "@/context/toastContext";
import { client } from "@/graphql/client";
import { graphql } from "@/graphql/generated";
import type { AnimeEditorTargetQuery } from "@/graphql/generated/graphql";
import useAuth from "@/hooks/useAuth";
import useSubmissionAppend from "@/hooks/useSubmissionAppend";
import useUnsavedChanges from "@/hooks/useUnsavedChanges";
import { type ContentDeletion, type DeletableKind, deleteContents } from "@/lib/client/content";
import {
    type AnimeDraft,
    type AnimeTarget,
    buildAnimeUpserts,
    type ContentStep,
    type EditableEntity,
    saveAnimeEditor,
    type SubmissionTarget,
    type UpsertProgress,
} from "@/lib/client/editorUpserts";
import { searchSeries, searchStudios } from "@/lib/client/search";
import { getErrorMessage } from "@/utils/errorHandling";

const ANIME_EDITOR_TARGET_QUERY = graphql(`
    query AnimeEditorTarget($slug: String!) {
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
                        ...ArtistFormArtist
                    }
                }
                group {
                    id
                    name
                    slug
                }
                song {
                    ...SongFormSong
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

const ANIME_EDITOR_STUDIO_QUERY = graphql(`
    query AnimeEditorStudio($slug: String!) {
        studio(slug: $slug) {
            id
            ...StudioFormStudioDetails
        }
    }
`);

type SeriesItem = EditableEntity<SeriesFormFields>;
type StudioItem = EditableEntity<StudioFormFields>;

const TABS = [
    { key: "general", label: "General" },
    { key: "images", label: "Images" },
    { key: "themes", label: "Themes" },
    { key: "resources", label: "Resources" },
    { key: "series", label: "Series" },
    { key: "studios", label: "Studios" },
    { key: "submissions", label: "Submissions" },
] as const;

type Tab = (typeof TABS)[number]["key"];

const EMPTY_ANIME: AnimeFormFields = {
    title: { romaji: "", english: "", native: "" },
    slug: "",
    season: null,
    year: null,
    format: null,
    synopsis: "",
};

function toAnimeTarget(anime: NonNullable<AnimeEditorTargetQuery["anime"]>): AnimeTarget {
    return {
        id: anime.id,
        images: anime.imagesV2.filter((image) => image.facet === "LARGE_COVER"),
        draft: {
            anime: {
                slug: anime.slug,
                year: anime.year,
                season: anime.season,
                format: anime.format,
                synopsis: anime.synopsis,
                modNotes: anime.modNotes,
                title: anime.title,
            },
            themes: anime.themes.map((theme) => ({
                ...theme,
                key: String(theme.id),
                staff: [...theme.staff]
                    .sort((a, b) => a.relevance - b.relevance)
                    .map((staff) => {
                        const artist = toArtistChoice(staff.artist);
                        const original = {
                            artistId: artist.id,
                            role: staff.role,
                            alias: staff.alias ?? null,
                            relevance: staff.relevance,
                        };

                        return { ...original, key: String(staff.id), id: staff.id, artist, original };
                    }),
                song: theme.song && toSongChoice(theme.song),
                entries: theme.entries.map((entry) => ({
                    ...entry,
                    key: String(entry.id),
                    notes: entry.notes ?? "",
                    resources: toResourceFormFields(entry.resources),
                })),
            })),
            synonyms: anime.synonyms.map((synonym) => ({
                id: String(synonym.id),
                publishedId: synonym.id,
                text: synonym.text,
                language: synonym.language ?? "",
            })),
            resources: toResourceFormFields(anime.resourcesV2),
            series: anime.series.edges.map(({ id, node }) => ({ id: String(id), linkId: id, entity: node })),
            studios: anime.studios.edges.map(({ id, node }) => ({ id: String(id), linkId: id, entity: node })),
        },
    };
}

function removedItems<T extends { id: string }>(previous: Array<T>, next: Array<T>) {
    return previous.filter((item) => !next.some((candidate) => candidate.id === item.id));
}

async function loadStudioDetails(studio: StudioItem): Promise<StudioItem> {
    if (studio.id === undefined || studio.resources !== undefined) {
        return studio;
    }

    const { data } = await client.query({
        query: ANIME_EDITOR_STUDIO_QUERY,
        variables: { slug: studio.original?.slug ?? studio.slug },
        fetchPolicy: "no-cache",
    });

    if (data?.studio?.id !== studio.id) {
        throw new Error("Studio not found.");
    }

    return { ...studio, ...toStudioDetails(data.studio) };
}

export function AnimeEditorPage({ slug }: { slug?: string }) {
    const router = useRouter();
    const { me, permissions, isLoading } = useAuth();
    const isModerator = permissions?.isModerator ?? false;
    const canOpenEditor = isModerator || permissions?.canCreateSubmission.allow;

    const { data, loading, error } = useQuery(
        ANIME_EDITOR_TARGET_QUERY,
        me && canOpenEditor && slug ? { variables: { slug }, fetchPolicy: "no-cache" } : skipToken,
    );
    const append = useSubmissionAppend("ANIME", data?.anime?.id);

    if (!router.isReady || (!me && isLoading) || loading || append.loading) {
        return <Text role="status">Loading form…</Text>;
    }

    if (!me) {
        return (
            <Card>
                <LoginGate />
            </Card>
        );
    }

    if (!canOpenEditor) {
        return (
            <Card $color="text-warning">
                <Text role="alert">
                    {permissions?.canCreateSubmission.reason ?? "You do not have permission to create a submission."}
                </Text>
            </Card>
        );
    }

    if (error) {
        return <Text role="alert">{error.message}</Text>;
    }

    if (slug && !data?.anime) {
        return <Text role="alert">Anime not found.</Text>;
    }

    if (append.error) {
        return (
            <Card $color="text-warning">
                <Text role="alert">{append.error}</Text>
            </Card>
        );
    }

    const submission = append.submission && { id: append.submission.id };

    if (!data?.anime) {
        const draft = append.submission?.rootChange?.animeSubmission;

        return (
            <AnimeEditor
                key={`new:${me.id}`}
                isModerator={isModerator}
                submission={submission}
                initialAnime={
                    draft
                        ? {
                              title: {
                                  romaji: draft.title.romaji ?? "",
                                  english: draft.title.english ?? null,
                                  native: draft.title.native ?? null,
                              },
                              slug: draft.slug ?? "",
                              season: draft.season ?? null,
                              year: draft.year ?? null,
                              format: draft.format ?? null,
                              synopsis: draft.synopsis ?? null,
                          }
                        : undefined
                }
            />
        );
    }

    return (
        <AnimeEditor
            key={`${data.anime.id}:${me.id}`}
            target={toAnimeTarget(data.anime)}
            isModerator={isModerator}
            submission={submission}
        />
    );
}

interface AnimeEditorProps {
    target?: AnimeTarget;
    isModerator: boolean;
    submission?: SubmissionTarget;
    initialAnime?: AnimeFormFields;
}

function AnimeEditor({ target: initialTarget, isModerator, submission, initialAnime }: AnimeEditorProps) {
    const router = useRouter();
    const [backfilledTarget, setBackfilledTarget] = useState<AnimeTarget>();
    const target = backfilledTarget ?? initialTarget;
    const progress = useRef<UpsertProgress>(new Map());
    const completedDeletes = useRef(new Set<string>());
    const saving = useRef(false);
    const markSaved = useUnsavedChanges();
    const [busy, setBusy] = useState(false);
    const [backfilling, setBackfilling] = useState(false);
    const [saved, setSaved] = useState(false);
    const [invalidField, setInvalidField] = useState<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>();
    const [error, setError] = useState<string>();
    const { dispatchToast } = useToasts();
    const [link, setLink] = useState<{ href: string; label: string }>();
    const [sources, setSources] = useState("");
    const [pendingSteps, setPendingSteps] = useState<Array<ContentStep>>();
    const [deletions, setDeletions] = useState<Array<ContentDeletion>>([]);
    const [activeTab, setActiveTab] = useState<Tab>("general");
    const [anime, setAnime] = useState<AnimeFormFields>(target?.draft.anime ?? initialAnime ?? EMPTY_ANIME);
    const [themes, setThemes] = useState<Array<ThemeFields>>(target?.draft.themes ?? []);
    const [synonyms, setSynonyms] = useState<Array<SynonymsFormFields>>(target?.draft.synonyms ?? []);
    const [resources, setResources] = useState<Array<ResourceFormFields>>(target?.draft.resources ?? []);
    const [series, setSeries] = useState<Array<EntityRepeaterItem<SeriesItem>>>(target?.draft.series ?? []);
    const [studios, setStudios] = useState<Array<EntityRepeaterItem<StudioItem>>>(target?.draft.studios ?? []);
    const [images, setImages] = useState<Array<ImageUploadFields>>([]);

    useEffect(() => {
        invalidField?.reportValidity();
    }, [invalidField]);

    const draft: AnimeDraft = { anime, themes, synonyms, resources, series, studios, images };
    const removedResourceIds = [
        ...studios.flatMap(({ entity }) => entity.removedResourceIds ?? []),
        ...themes.flatMap((theme) => [
            ...(theme.song?.removedResourceIds ?? []),
            ...theme.entries.flatMap((entry) => entry.removedResourceIds ?? []),
        ]),
    ];
    const pendingDeletes: Array<ContentDeletion> = [
        ...deletions,
        ...removedResourceIds.map((id) => ({ kind: "resource" as const, id })),
        ...studios.flatMap(({ entity }) => (entity.removedImageIds ?? []).map((id) => ({ kind: "image" as const, id }))),
    ];
    const tabs = TABS.filter((tab) => tab.key !== "submissions" || (isModerator && target));

    async function refreshBackfill() {
        if (!target) return;

        const { data } = await client.query({
            query: ANIME_EDITOR_TARGET_QUERY,
            variables: { slug: target.draft.anime.slug },
            fetchPolicy: "no-cache",
        });

        if (!data?.anime || data.anime.id !== target.id) throw new Error("Anime not found.");

        const updated = toAnimeTarget(data.anime);
        const resources = removedItems(updated.draft.resources, target.draft.resources);
        const studios = removedItems(updated.draft.studios, target.draft.studios);

        setResources((current) => [...current, ...resources]);
        setStudios((current) => [...current, ...studios]);
        setBackfilledTarget({
            ...target,
            images: updated.images,
            draft: {
                ...target.draft,
                resources: [
                    ...target.draft.resources,
                    ...resources,
                ],
                studios: [
                    ...target.draft.studios,
                    ...studios,
                ],
            },
        });
    }

    function queueDelete(kind: DeletableKind, publishedId: number | undefined, stepKey: string) {
        const id = publishedId ?? progress.current.get(stepKey)?.id;

        if (!isModerator || id === undefined) {
            return;
        }

        setDeletions((current) =>
            current.some((item) => item.kind === kind && item.id === id) ? current : [...current, { kind, id }],
        );
    }

    function restoreLink<TEntity extends { id?: number }>(
        kind: "animeSeries" | "animeStudio",
        entity: TEntity,
        original: Array<EntityRepeaterItem<TEntity>> | undefined,
    ) {
        const row = original?.find((item) => item.entity.id === entity.id);
        const linkId = row?.linkId;

        if (
            !isModerator ||
            entity.id === undefined ||
            linkId === undefined ||
            completedDeletes.current.has(`${kind}:${linkId}`) ||
            !deletions.some((item) => item.kind === kind && item.id === linkId)
        ) {
            return undefined;
        }

        setDeletions((current) => current.filter((item) => item.kind !== kind || item.id !== linkId));

        return row;
    }

    function revealInvalidField(form: HTMLFormElement) {
        const field = form.querySelector<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
            "input:invalid, select:invalid, textarea:invalid",
        );

        if (!field) {
            return false;
        }

        const tab = TABS.find(({ key }) => key === field.closest<HTMLElement>("[data-tab]")?.dataset.tab);

        if (tab) {
            setActiveTab(tab.key);
        }

        setInvalidField(field);

        return true;
    }

    async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();

        if (saving.current || backfilling || saved || activeTab === "submissions") {
            return;
        }

        setError(undefined);

        if (!pendingSteps && revealInvalidField(event.currentTarget)) {
            return;
        }

        saving.current = true;
        setBusy(true);

        const isSubmission = !isModerator;
        let steps = pendingSteps;

        try {
            if (isSubmission && pendingDeletes.length) {
                throw new Error("Only moderators can remove published records or links.");
            }

            steps ??= buildAnimeUpserts(draft, target, isSubmission, sources);

            // A replacement also removes the old cover, so apply explicit image removals first.
            await deleteContents(pendingDeletes.filter(({ kind }) => kind === "image"), completedDeletes.current);
            const id = await saveAnimeEditor(steps, progress.current, isSubmission, submission);

            if (!isSubmission) {
                await deleteContents(pendingDeletes.filter(({ kind }) => kind !== "image"), completedDeletes.current);
            }

            markSaved();
            setSaved(true);

            if (isSubmission) {
                dispatchToast(
                    `submission-${id}`,
                    <Toast>
                        Submission #{id} {submission ? "updated" : "sent for review"}.
                    </Toast>,
                );
                setLink({ href: `/submissions/${id}`, label: "View submission" });
                return;
            }

            dispatchToast(`anime-save`, <Toast>{anime.title.romaji} saved.</Toast>);

            const destination = `/anime/${anime.slug}`;
            const navigated = await router.replace(destination).catch(() => false);

            if (!navigated) {
                setLink({ href: destination, label: "Go to anime" });
            }
        } catch (error) {
            const message = getErrorMessage(error, "Unable to save the anime.");
            const submissionId = isSubmission ? progress.current.get("anime")?.id : undefined;

            if (submissionId !== undefined && steps) {
                setPendingSteps(steps);
                setError(`${message} Submission #${submissionId} is incomplete. Retry to continue sending it.`);
            } else {
                setError(
                    progress.current.size
                        ? `${message} Earlier changes were saved. Retry will reuse their IDs.`
                        : message,
                );
            }
        } finally {
            saving.current = false;
            setBusy(false);
        }
    }

    return (
        <EditorLayout
            tabs={tabs}
            activeTab={activeTab}
            onTabChange={setActiveTab}
            onSubmit={(event) => void handleSubmit(event)}
            busy={busy}
            canSave={!backfilling && !saved && activeTab !== "submissions"}
            disabled={busy || backfilling || saved || !!pendingSteps}
            error={error}
            link={link}
            viewLink={target && { label: "View anime", href: `/anime/${encodeURIComponent(target.draft.anime.slug)}` }}
            beforeSave={
                isModerator && target && !submission && (
                    <BackfillAnimeForm
                        animeId={target.id}
                        hasAniList={target.draft.resources.some((resource) => resource.site === "ANILIST")}
                        disabled={busy || saved || !!pendingSteps}
                        busy={backfilling}
                        onBusyChange={setBackfilling}
                        onSaved={refreshBackfill}
                    />
                )
            }
            sidebar={
                <>
                    {target && (
                        <DeleteContentButton
                            kind="anime"
                            id={target.id}
                            title={target.draft.anime.title.romaji}
                            disabled={busy || backfilling}
                            onDeleted={markSaved}
                        />
                    )}
                    {isModerator && !saved && pendingDeletes.length > 0 && (
                        <Text role="status">Removals pending on save: {pendingDeletes.length}</Text>
                    )}
                </>
            }
        >
            {!isModerator && !submission && (
                <SubmissionSources id="submission-sources" value={sources} onChange={setSources} />
            )}
            <FormTabPanel data-tab="general" hidden={activeTab !== "general"}>
                <FormSection>
                    <FormSectionTitle>Anime</FormSectionTitle>
                    <AnimeForm value={anime} setValue={setAnime} withModNotes={isModerator} />
                </FormSection>
                <FormSection>
                    <SynonymsRepeater
                        header={<FormSectionTitle>Synonyms</FormSectionTitle>}
                        value={synonyms}
                        canRemovePublished={isModerator}
                        onChange={(value) => {
                            removedItems(synonyms, value).forEach((item) =>
                                queueDelete("synonym", item.publishedId, `synonym:${item.id}`),
                            );
                            setSynonyms(value);
                        }}
                    />
                </FormSection>
            </FormTabPanel>
            {activeTab === "images" && (
                <FormSection>
                    <FormSectionTitle>Images</FormSectionTitle>
                    <ImageUploadField
                        label="Cover image"
                        size="large"
                        current={target?.images}
                        removedImageIds={deletions.filter(({ kind }) => kind === "image").map(({ id }) => id)}
                        onRemoveCurrent={
                            isModerator
                                ? (ids) =>
                                      setDeletions((current) => [
                                          ...current.filter(({ kind }) => kind !== "image"),
                                          ...ids.map((id) => ({ kind: "image" as const, id })),
                                      ])
                                : undefined
                        }
                        value={images}
                        onChange={setImages}
                        onError={setError}
                    />
                </FormSection>
            )}
            {activeTab === "themes" && (
                <FormTabPanel data-tab="themes">
                    <ThemesForm
                        value={themes}
                        onChange={setThemes}
                        isModerator={isModerator}
                        deletedSongIds={deletions.filter((item) => item.kind === "song").map((item) => item.id)}
                        deletedStaffIds={deletions.filter((item) => item.kind === "songStaff").map((item) => item.id)}
                        onDelete={queueDelete}
                    />
                </FormTabPanel>
            )}
            {activeTab === "resources" && (
                <FormSection>
                    <ResourcesRepeater
                        header={<FormSectionTitle>Resources</FormSectionTitle>}
                        value={resources}
                        canRemovePublished={isModerator}
                        onChange={(value) => {
                            removedItems(resources, value).forEach((item) =>
                                queueDelete("resource", item.publishedId, `resource:${item.id}`),
                            );
                            setResources(value);
                        }}
                    />
                </FormSection>
            )}
            {activeTab === "series" && (
                <FormSection>
                    <EntityRepeater<SeriesItem, SeriesFormFields>
                        header={<FormSectionTitle>Series</FormSectionTitle>}
                        entityLabel="Series"
                        value={series}
                        onChange={setSeries}
                        canDetachPublished={isModerator}
                        canEditPublished={isModerator}
                        onDetach={(item) => queueDelete("animeSeries", item.linkId, `anime-series:${item.id}`)}
                        restoreLink={(entity) => restoreLink("animeSeries", entity, target?.draft.series)}
                        search={async (term) =>
                            (await searchSeries(term.trim())).map((item) => ({ ...item, original: item }))
                        }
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
                                to={item.id === undefined ? undefined : `/series/${item.slug}`}
                            />
                        )}
                        initialDraft={() => ({ title: { romaji: "" }, slug: "" })}
                        isDraftValid={(draft) => Boolean(draft.title.romaji.trim() && draft.slug.trim())}
                        renderFields={(draft, setDraft) => <SeriesForm value={draft} setValue={setDraft} />}
                        onSave={async (draft, id) => ({ ...draft, id, dirty: true })}
                    />
                </FormSection>
            )}
            {activeTab === "studios" && (
                <FormSection>
                    <EntityRepeater<StudioItem, StudioFormFields>
                        header={<FormSectionTitle>Studios</FormSectionTitle>}
                        entityLabel="Studio"
                        value={studios}
                        onChange={setStudios}
                        canDetachPublished={isModerator}
                        canEditPublished={isModerator}
                        onDetach={(item) => queueDelete("animeStudio", item.linkId, `anime-studio:${item.id}`)}
                        restoreLink={(entity) => restoreLink("animeStudio", entity, target?.draft.studios)}
                        search={async (term) =>
                            (await searchStudios(term.trim())).map((item) => ({ ...item, original: item }))
                        }
                        loadEditDraft={loadStudioDetails}
                        getResultKey={(item) => item.id ?? item.slug}
                        getResultLabel={(item) => item.name}
                        renderResult={(item) => <StudioSummaryCard studio={item} />}
                        renderSaved={(item) => <StudioSummaryCard studio={item} linkToStudio={item.id !== undefined} />}
                        initialDraft={() => ({ name: "", slug: "", resources: [] })}
                        isDraftValid={(draft) => Boolean(draft.name.trim() && draft.slug.trim())}
                        renderFields={(draft, setDraft) => (
                            <StudioForm
                                value={draft}
                                setValue={setDraft}
                                withResources
                                withImages
                                canDeletePublishedImages={isModerator}
                                canDeletePublishedResources={isModerator}
                            />
                        )}
                        onSave={async (draft, id) => ({ ...draft, id, dirty: true })}
                    />
                </FormSection>
            )}
            {activeTab === "submissions" && target && <SubmissionList target={{ type: "ANIME", id: target.id }} />}
        </EditorLayout>
    );
}
