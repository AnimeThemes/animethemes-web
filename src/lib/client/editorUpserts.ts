import type { AnimeFormFields } from "@/components/form/AnimeForm";
import type { ArtistChoice, ArtistMemberFields } from "@/components/form/ArtistForm";
import type { GroupChoice } from "@/components/form/GroupForm";
import type { CurrentImage, ImageUploadFields } from "@/components/form/ImageUploadField";
import type { ResourceFormFields } from "@/components/form/ResourceForm";
import type { SeriesFormFields } from "@/components/form/SeriesForm";
import type { SongChoice } from "@/components/form/SongForm";
import type { StudioFormFields } from "@/components/form/StudioForm";
import type { SynonymsFormFields } from "@/components/form/SynonymsForm";
import type { ThemeFields } from "@/components/form/ThemeForm";
import type { EntityRepeaterItem } from "@/components/repeater/EntityRepeater";
import {
    type ContentDeletion,
    deleteContents,
    saveContent,
    type SaveInput,
    type SaveOperation,
    uploadImage,
    type UploadImageInput,
} from "@/lib/client/content";
import { getErrorMessage } from "@/utils/errorHandling";

export type EditableEntity<T> = T & { id?: number; dirty?: boolean; original?: T };

export interface AnimeDraft {
    anime: AnimeFormFields;
    themes: Array<ThemeFields>;
    synonyms: Array<SynonymsFormFields>;
    resources: Array<ResourceFormFields>;
    series: Array<EntityRepeaterItem<EditableEntity<SeriesFormFields>>>;
    studios: Array<EntityRepeaterItem<EditableEntity<StudioFormFields>>>;
    images?: Array<ImageUploadFields>;
}

export interface AnimeTarget {
    id: number;
    draft: AnimeDraft;
    images?: Array<CurrentImage>;
}

type Reference = number | { ref: string };

type WithReferences<T> = T extends number ? Reference : T extends object ? { [K in keyof T]: WithReferences<T[K]> } : T;

type ImageOwner = { anime: Reference } | { artist: Reference } | { studio: Reference };

type ResourceOwner = ImageOwner | { song: Reference } | { entry: Reference };

interface ImageStep {
    operation: "uploadImage";
    key: string;
    id?: undefined;
    input: { entity: ImageOwner };
    file: File;
}

export type ContentStep =
    | {
          [K in SaveOperation]: { operation: K; key: string; id?: number; input: WithReferences<SaveInput<K>> };
      }[SaveOperation]
    | ImageStep;

export type UpsertProgress = Map<string, { id: number; publishedId?: number; input: string }>;

const SUBMISSION_PARENT_FIELDS: Partial<Record<ContentStep["operation"], string>> = {
    saveTheme: "animeId",
    saveEntry: "themeId",
    saveSongStaff: "songId",
    saveSynonym: "entity",
    saveResource: "entity",
    uploadImage: "entity",
    saveArtistMember: "artistId",
    saveThemeStaff: "themeId",
};

const SUBMISSION_REFERENCE_FIELDS: Partial<Record<string, string>> = {
    artistId: "artistSubmissionId",
    groupId: "groupSubmissionId",
    memberId: "memberSubmissionId",
    seriesId: "seriesSubmissionId",
    songId: "songSubmissionId",
    studioId: "studioSubmissionId",
    themeId: "themeSubmissionId",
};

const SUBMISSION_CHANGES = new Set<ContentStep["operation"]>([
    "saveTheme",
    "saveEntry",
    "saveSongStaff",
    "saveResource",
    "saveSynonym",
    "saveAnimeSeries",
    "saveAnimeStudio",
    "uploadImage",
    "saveArtistMember",
    "saveThemeStaff",
    "saveSong",
    "saveThemeGroup",
    "saveArtist",
    "saveSeries",
    "saveStudio",
]);

export const ARTIST_EDITOR_ROOT = "artist-root";

export interface SubmissionTarget {
    id: number;
    changeId?: number;
}

function animeInput(anime: AnimeFormFields) {
    return {
        ...anime,
        title: {
            romaji: anime.title.romaji.trim(),
            english: anime.title.english?.trim(),
            native: anime.title.native?.trim(),
        },
        slug: anime.slug.trim(),
        synopsis: anime.synopsis?.trim(),
        modNotes: anime.modNotes?.trim(),
    };
}

function artistInput(artist: Pick<ArtistChoice, "name" | "slug" | "information">) {
    return {
        name: { main: artist.name.main.trim(), native: artist.name.native?.trim() },
        slug: artist.slug.trim(),
        information: artist.information?.trim() || null,
    };
}

function groupInput(group: GroupChoice) {
    return { name: group.name.trim(), slug: group.slug.trim() };
}

function songInput(title: SongChoice["title"]) {
    return { title: { romaji: title.romaji?.trim(), native: title.native?.trim() } };
}

function seriesInput(series: SeriesFormFields) {
    return { title: { romaji: series.title.romaji.trim() }, slug: series.slug.trim() };
}

function studioInput(studio: Pick<StudioFormFields, "name" | "slug">) {
    return { name: studio.name.trim(), slug: studio.slug.trim() };
}

function synonymInput(synonym: Pick<SynonymsFormFields, "text" | "language">) {
    return { text: synonym.text.trim(), language: synonym.language?.trim() || null };
}

function artistSynonymSteps(artist: ArtistChoice, artistId: Reference, original?: ArtistChoice): Array<ContentStep> {
    return (artist.synonyms ?? []).flatMap((synonym) => {
        const fields = synonymInput(synonym);

        if (!fields.text) {
            throw new Error("Enter text for each synonym.");
        }

        const id = synonym.publishedId;

        const previous = id === undefined ? undefined : original?.synonyms?.find((entry) => entry.publishedId === id);

        const input = previous
            ? changedFields(fields, synonymInput(previous))
            : { ...fields, entity: { artist: artistId } };

        return hasChanges(input) ? [{ operation: "saveSynonym", key: `synonym:${synonym.id}`, id, input }] : [];
    });
}

function resourceInput(resource: Pick<ResourceFormFields, "link" | "site" | "external_id" | "as">) {
    return {
        link: resource.link?.trim(),
        site: resource.site,
        externalId: resource.external_id,
        as: resource.as?.trim(),
    };
}

function memberInput(member: Pick<ArtistMemberFields, "alias" | "as" | "notes">, relevance?: number) {
    return {
        alias: member.alias?.trim() || null,
        as: member.as?.trim() || null,
        notes: member.notes?.trim() || null,
        relevance,
    };
}

function changedFields(input: object, original: object): object {
    const before = Object.fromEntries(Object.entries(original));

    return Object.fromEntries(
        Object.entries(input).flatMap(([key, value]) => {
            const previous = before[key];

            if (JSON.stringify(value) === JSON.stringify(previous)) {
                return [];
            }

            if (value && previous && typeof value === "object" && typeof previous === "object" && !("ref" in value)) {
                const changes = changedFields(value, previous);

                return Object.keys(changes).length ? [[key, changes]] : [];
            }

            return [[key, value]];
        }),
    );
}

function hasChanges(input: object) {
    return Object.keys(input).length > 0;
}

function editedResources(resources: Array<ResourceFormFields> = []) {
    return resources.filter(
        (resource) =>
            resource.publishedId === undefined ||
            (resource.dirty &&
                (!resource.original ||
                    hasChanges(changedFields(resourceInput(resource), resourceInput(resource.original))))),
    );
}

function resourceStep(resource: ResourceFormFields, entity?: ResourceOwner): ContentStep {
    if (!resource.site || !resource.link?.trim()) {
        throw new Error("Select a site and enter a link for each resource.");
    }

    const fields = resourceInput(resource);
    const input = resource.original ? changedFields(fields, resourceInput(resource.original)) : fields;

    return {
        operation: "saveResource",
        key: `resource:${resource.id}`,
        id: resource.publishedId,
        input: { ...input, entity },
    };
}

function imageSteps(images: Array<ImageUploadFields> = [], entity: ImageOwner): Array<ImageStep> {
    return images.map((image) => ({
        operation: "uploadImage",
        key: `image:${image.id}`,
        input: { entity },
        file: image.file,
    }));
}

function memberSteps(
    artist: ArtistChoice,
    artistId: Reference,
    memberReference: (member: ArtistChoice) => Reference,
    keepReferences: boolean,
): Array<ContentStep> {
    return (artist.members ?? []).flatMap((member, index): Array<ContentStep> => {
        if (!member.member) {
            throw new Error(`Select an artist for every member of ${artist.name.main}.`);
        }

        const relevance = index + 1;

        if (member.id !== undefined && !member.dirty && member.original?.relevance === relevance) {
            return [];
        }

        const memberId = memberReference(member.member);
        const fields = { ...memberInput(member, relevance), memberId };
        const input =
            member.id !== undefined && member.original
                ? changedFields(fields, {
                      ...memberInput(member.original, member.original.relevance),
                      memberId: member.original.memberId,
                  })
                : fields;

        if (member.id !== undefined && !hasChanges(input)) {
            return [];
        }

        return [
            {
                operation: "saveArtistMember",
                key: `artist-member:${member.key}`,
                id: member.id,
                input: {
                    ...input,
                    ...(keepReferences ? { memberId } : {}),
                    artistId: member.id === undefined || keepReferences ? artistId : undefined,
                },
            } as ContentStep,
        ];
    });
}

class StepList {
    private steps = new Map<string, ContentStep>();

    add(step: ContentStep): Reference {
        this.steps.set(step.key, step);

        return { ref: step.key };
    }

    has(key: string) {
        return this.steps.has(key);
    }

    toArray() {
        return [...this.steps.values()];
    }
}

function buildAnimeSteps(draft: AnimeDraft, animeId: number | undefined, isSubmission: boolean, sources = "") {
    const steps = new StepList();
    const visitedArtists = new Set<string>();

    function artistReference(artist: ArtistChoice): Reference {
        const visitKey = String(artist.id ?? artist.localId);
        const firstVisit = !visitedArtists.has(visitKey);

        visitedArtists.add(visitKey);

        if (isSubmission && artist.id !== undefined) {
            if (firstVisit) {
                imageSteps(artist.images, { artist: artist.id }).forEach((step) => steps.add(step));
                memberSteps(artist, artist.id, artistReference, true).forEach((step) => steps.add(step));
            }

            return artist.id;
        }

        const input = artist.original
            ? changedFields(artistInput(artist), artistInput(artist.original))
            : artistInput(artist);
        const artistId =
            artist.id !== undefined && (!artist.original || !hasChanges(input))
                ? artist.id
                : steps.add({
                      operation: "saveArtist",
                      key: `artist:${artist.id ?? artist.localId}`,
                      id: artist.id,
                      input,
                  });

        for (const resource of editedResources(artist.resources)) {
            steps.add(resourceStep(resource, { artist: artistId }));
        }

        if (firstVisit) {
            if (artist.id === undefined) {
                artistSynonymSteps(artist, artistId).forEach((step) => steps.add(step));
            }

            imageSteps(artist.images, { artist: artistId }).forEach((step) => steps.add(step));
            memberSteps(artist, artistId, artistReference, isSubmission).forEach((step) => steps.add(step));
        }

        return artistId;
    }

    function addSeries({ id, linkId, entity }: AnimeDraft["series"][number], anime: Reference) {
        const full = seriesInput(entity);
        const input =
            entity.original && linkId === undefined ? changedFields(full, seriesInput(entity.original)) : full;
        const keepPublished =
            entity.id !== undefined &&
            (isSubmission || (linkId === undefined && (!entity.dirty || !hasChanges(input))));
        const seriesId = keepPublished
            ? entity.id!
            : steps.add({ operation: "saveSeries", key: `series:${id}`, id: entity.id, input });

        steps.add({
            operation: "saveAnimeSeries",
            key: `anime-series:${id}`,
            id: linkId,
            input: { animeId: anime, seriesId },
        });
    }

    function addStudio({ id, linkId, entity }: AnimeDraft["studios"][number], anime: Reference) {
        const full = studioInput(entity);
        const input =
            entity.original && linkId === undefined ? changedFields(full, studioInput(entity.original)) : full;
        const keepPublished =
            entity.id !== undefined &&
            (isSubmission || (linkId === undefined && (!entity.dirty || !hasChanges(input))));
        const studioId = keepPublished
            ? entity.id!
            : steps.add({ operation: "saveStudio", key: `studio:${id}`, id: entity.id, input });

        steps.add({
            operation: "saveAnimeStudio",
            key: `anime-studio:${id}`,
            id: linkId,
            input: { animeId: anime, studioId },
        });

        if (!isSubmission || entity.id === undefined) {
            for (const resource of editedResources(entity.resources)) {
                steps.add(resourceStep(resource, { studio: studioId }));
            }
        }

        imageSteps(entity.images, { studio: studioId }).forEach((step) => steps.add(step));
    }

    function addSong(theme: ThemeFields, song: SongChoice): Reference {
        const input = song.original
            ? changedFields(songInput(song.title), songInput(song.original.title))
            : songInput(song.title);
        const songId =
            song.id === undefined || (song.original && hasChanges(input))
                ? steps.add({ operation: "saveSong", key: `song:${song.id ?? song.localId}`, id: song.id, input })
                : song.id;

        for (const resource of editedResources(song.resources)) {
            steps.add(resourceStep(resource, { song: songId }));
        }

        const updateOrder = song.staffOrderChanged || song.staff.some((staff) => staff.id === undefined);

        for (const [index, staff] of song.staff.entries()) {
            if (!staff.artist) {
                throw new Error(`Select an artist for every staff credit in ${theme.slug}.`);
            }

            const relevance = updateOrder ? index + 1 : staff.relevance;
            const hasEditedArtist = staff.artist.original || staff.member?.original;

            if (staff.id !== undefined && !staff.dirty && !hasEditedArtist && relevance === staff.relevance) {
                continue;
            }

            const fields = {
                artistId: artistReference(staff.artist),
                memberId: staff.member ? artistReference(staff.member) : null,
                alias: staff.alias?.trim() || null,
                as: staff.as?.trim() || null,
                memberAlias: staff.member ? staff.memberAlias?.trim() || null : null,
                memberAs: staff.member ? staff.memberAs?.trim() || null : null,
                role: staff.role.trim(),
                relevance,
            };
            const original = staff.original;
            const input = original
                ? changedFields(fields, {
                      artistId: original.artist?.id,
                      memberId: original.member?.id ?? null,
                      alias: original.alias?.trim() || null,
                      as: original.as?.trim() || null,
                      memberAlias: original.member ? original.memberAlias?.trim() || null : null,
                      memberAs: original.member ? original.memberAs?.trim() || null : null,
                      role: original.role.trim(),
                      relevance: original.relevance,
                  })
                : fields;

            if (hasChanges(input)) {
                steps.add({
                    operation: "saveSongStaff",
                    key: `staff:${staff.key}`,
                    id: staff.id,
                    input: { ...input, songId: staff.id === undefined || isSubmission ? songId : undefined },
                });
            }
        }

        return songId;
    }

    function addThemeStaff(theme: ThemeFields, themeId: Reference) {
        for (const [index, staff] of (theme.staff ?? []).entries()) {
            if (!staff.artist || !staff.role.trim()) {
                throw new Error(`Select an artist and enter a role for every staff credit in ${theme.slug}.`);
            }

            const relevance = index + 1;

            if (staff.id !== undefined && !staff.dirty && staff.original?.relevance === relevance) {
                continue;
            }

            const artistId = artistReference(staff.artist);
            const fields = { role: staff.role.trim(), alias: staff.alias?.trim() || null, relevance, artistId };
            const original = staff.original;
            const input =
                staff.id !== undefined && original
                    ? changedFields(fields, {
                          role: original.role.trim(),
                          alias: original.alias?.trim() || null,
                          relevance: original.relevance,
                          artistId: original.artistId,
                      })
                    : fields;

            if (staff.id !== undefined && !hasChanges(input)) {
                continue;
            }

            steps.add({
                operation: "saveThemeStaff",
                key: `theme-staff:${staff.key}`,
                id: staff.id,
                input: {
                    ...input,
                    ...(isSubmission ? { artistId } : {}),
                    themeId: staff.id === undefined || isSubmission ? themeId : undefined,
                },
            } as ContentStep);
        }
    }

    function addTheme(theme: ThemeFields, anime: Reference) {
        if (!theme.type || !theme.slug.trim()) {
            throw new Error("Select a type and enter a slug for each theme.");
        }

        const { group, song } = theme;
        const groupId =
            group?.id ??
            (group
                ? steps.add({ operation: "saveThemeGroup", key: `group:${group.localId}`, input: groupInput(group) })
                : null);
        const songId = song ? addSong(theme, song) : null;
        const themeId = steps.add({
            operation: "saveTheme",
            key: `theme:${theme.key}`,
            id: theme.id,
            input: {
                animeId: anime,
                groupId,
                songId,
                type: theme.type,
                sequence: theme.sequence,
                slug: theme.slug.trim(),
            },
        });

        addThemeStaff(theme, themeId);

        for (const entry of theme.entries) {
            if (entry.version == null) {
                throw new Error(`Enter a version for every entry in ${theme.slug}.`);
            }

            const entryId = steps.add({
                operation: "saveEntry",
                key: `entry:${entry.key}`,
                id: entry.id,
                input: {
                    themeId,
                    version: entry.version,
                    episodes: entry.episodes?.trim(),
                    notes: entry.notes?.trim(),
                    spoiler: entry.spoiler,
                    nsfw: entry.nsfw,
                },
            });

            for (const resource of editedResources(entry.resources)) {
                steps.add(resourceStep(resource, { entry: entryId }));
            }
        }
    }

    const anime = steps.add({
        operation: "saveAnime",
        key: "anime",
        id: animeId,
        input: { ...animeInput(draft.anime), ...(isSubmission ? { submissionSources: sources.trim() } : {}) },
    });

    imageSteps(draft.images, { anime }).forEach((step) => steps.add(step));

    for (const synonym of draft.synonyms) {
        if (!synonym.text.trim()) {
            throw new Error("Enter text for each synonym.");
        }

        steps.add({
            operation: "saveSynonym",
            key: `synonym:${synonym.id}`,
            id: synonym.publishedId,
            input: { entity: { anime }, text: synonym.text.trim(), language: synonym.language?.trim() },
        });
    }

    for (const resource of draft.resources) {
        steps.add(resourceStep(resource, { anime }));
    }

    draft.series.forEach((series) => addSeries(series, anime));
    draft.studios.forEach((studio) => addStudio(studio, anime));
    draft.themes.forEach((theme) => addTheme(theme, anime));

    return steps.toArray();
}

export function buildAnimeUpserts(
    draft: AnimeDraft,
    target: AnimeTarget | undefined,
    isSubmission: boolean,
    sources: string,
): Array<ContentStep> {
    const steps = buildAnimeSteps(draft, target?.id, isSubmission, sources);

    if (!target) {
        return steps;
    }

    const originals = new Map(buildAnimeSteps(target.draft, target.id, isSubmission).map((step) => [step.key, step]));
    const patches = new Map<string, object>();

    for (const step of steps) {
        const original = originals.get(step.key);

        if (!original || step.id !== original.id) {
            patches.set(step.key, step.input);
            continue;
        }

        const patch = changedFields(step.input, original.input);

        if (step.operation === "saveAnime" || hasChanges(patch)) {
            patches.set(step.key, patch);
        }
    }

    const unchangedPublishedIds = new Map(
        steps.flatMap((step) =>
            step.id !== undefined && !patches.has(step.key) ? [[step.key, step.id] as const] : [],
        ),
    );

    function withPublishedIds(input: object): object {
        return Object.fromEntries(
            Object.entries(input).map(([key, value]) => {
                if (value === null || typeof value !== "object") {
                    return [key, value];
                }

                if ("ref" in value) {
                    return [key, unchangedPublishedIds.get(value.ref) ?? value];
                }

                return [key, withPublishedIds(value)];
            }),
        );
    }

    return steps.flatMap((step) => {
        let patch = patches.get(step.key);
        const parentField = SUBMISSION_PARENT_FIELDS[step.operation];

        if (!patch) {
            return [];
        }

        if (isSubmission && parentField) {
            patch = { ...patch, [parentField]: Object.fromEntries(Object.entries(step.input))[parentField] };
        }

        return [{ ...step, input: withPublishedIds(patch) } as ContentStep];
    });
}

function resolveReferences(input: object, progress: UpsertProgress, isSubmission: boolean): object {
    function saved(reference: string) {
        const result = progress.get(reference);

        if (!result) {
            throw new Error(`Missing result for ${reference}.`);
        }

        return result;
    }

    return Object.fromEntries(
        Object.entries(input).flatMap(([key, value]) => {
            if (value === null || typeof value !== "object") {
                return [[key, value]];
            }

            if (isSubmission && key === "entity") {
                const [owner, reference] = Object.entries(value)[0] as [string, unknown];

                if (
                    reference &&
                    typeof reference === "object" &&
                    "ref" in reference &&
                    typeof reference.ref === "string"
                ) {
                    const { id, publishedId } = saved(reference.ref);

                    return publishedId === undefined
                        ? [["submissionEntity", { [owner]: id }]]
                        : [
                              ["entity", { [owner]: publishedId }],
                              ["submissionEntity", { [owner]: id }],
                          ];
                }
            }

            if (!("ref" in value)) {
                return [[key, resolveReferences(value, progress, isSubmission)]];
            }

            const { id, publishedId } = saved(value.ref);

            if (!isSubmission) {
                return [[key, id]];
            }

            if (key === "animeId") {
                return publishedId === undefined ? [] : [[key, publishedId]];
            }

            const submissionField = SUBMISSION_REFERENCE_FIELDS[key];

            if (!submissionField) {
                throw new Error("The GraphQL schema does not support this relation in a submission.");
            }

            return publishedId === undefined
                ? [[submissionField, id]]
                : [
                      [key, publishedId],
                      [submissionField, id],
                  ];
        }),
    );
}

async function applySteps(
    steps: Array<ContentStep>,
    progress: UpsertProgress,
    isSubmission: boolean,
    rootKey = "anime",
) {
    for (const step of steps) {
        try {
            const resolved = resolveReferences(step.input, progress, isSubmission);
            const needsSubmission = isSubmission && step.key !== rootKey && SUBMISSION_CHANGES.has(step.operation);
            const submissionId = needsSubmission ? progress.get(rootKey)?.id : undefined;

            if (needsSubmission && submissionId === undefined) {
                throw new Error("The submission has not been saved.");
            }

            const input = submissionId === undefined ? resolved : { ...resolved, submissionId };
            const fingerprint = JSON.stringify(
                step.operation === "uploadImage"
                    ? { input, file: [step.file.name, step.file.size, step.file.lastModified] }
                    : input,
            );
            const previous = progress.get(step.key);

            if (previous?.input === fingerprint) {
                continue;
            }

            if (isSubmission && previous) {
                throw new Error("The server does not expose an ID argument for editing a saved submission.");
            }

            const id = isSubmission ? step.id : (previous?.id ?? step.id);
            const savedId =
                step.operation === "uploadImage"
                    ? await uploadImage(input as UploadImageInput, step.file)
                    : await saveContent(step.operation, id, input);

            progress.set(step.key, { id: savedId, publishedId: step.id, input: fingerprint });
        } catch (error) {
            throw new Error(`${step.operation}: ${getErrorMessage(error, "The server rejected the change.")}`);
        }
    }
}

async function appendToSubmission(
    steps: Array<ContentStep>,
    progress: UpsertProgress,
    rootKey: string,
    target: SubmissionTarget,
) {
    const root = steps.find((step) => step.key === rootKey);

    if (root && !progress.has(rootKey)) {
        const input = Object.fromEntries(Object.entries(root.input).filter(([key]) => key !== "submissionSources"));

        if (hasChanges(input)) {
            await saveContent(root.operation as SaveOperation, root.operation === "saveArtist" ? root.id : undefined, {
                ...input,
                submissionId: target.id,
                ...(target.changeId === undefined ? {} : { changeId: target.changeId }),
            });
        }

        progress.set(rootKey, { id: target.id, publishedId: root.id, input: JSON.stringify(input) });
    }

    return steps.filter((step) => step.key !== rootKey);
}

export async function saveAnimeEditor(
    steps: Array<ContentStep>,
    progress: UpsertProgress,
    isSubmission: boolean,
    target?: SubmissionTarget,
) {
    await applySteps(
        target ? await appendToSubmission(steps, progress, "anime", target) : steps,
        progress,
        isSubmission,
    );

    const anime = progress.get("anime");

    if (!anime) {
        throw new Error("The anime was not saved.");
    }

    return anime.id;
}

export async function saveThemeGroup(group: GroupChoice): Promise<GroupChoice> {
    return { ...group, id: await saveContent("saveThemeGroup", group.id, groupInput(group)) };
}

export async function saveSong(song: SongChoice, original?: SongChoice): Promise<SongChoice> {
    const input = original ? changedFields(songInput(song.title), songInput(original.title)) : songInput(song.title);

    if (song.id !== undefined && !hasChanges(input)) {
        return song;
    }

    return { ...song, id: await saveContent("saveSong", song.id, input) };
}

function newArtistReference(steps: Array<ContentStep>) {
    return (member: ArtistChoice): Reference => {
        if (member.id !== undefined) {
            return member.id;
        }

        const key = `artist:${member.localId}`;

        if (!steps.some((step) => step.key === key)) {
            steps.push({ operation: "saveArtist", key, input: artistInput(member) });
            steps.push(...artistSynonymSteps(member, { ref: key }));
        }

        return { ref: key };
    };
}

function artistDeletions(artist: ArtistChoice): Array<ContentDeletion> {
    return [
        ...(artist.removedImageIds ?? []).map((id) => ({ kind: "image" as const, id })),
        ...(artist.removedMemberIds ?? []).map((id) => ({ kind: "artistMember" as const, id })),
        ...(artist.removedResourceIds ?? []).map((id) => ({ kind: "resource" as const, id })),
        ...(artist.removedSynonymIds ?? []).map((id) => ({ kind: "synonym" as const, id })),
    ];
}

export async function savePublishedArtist(
    artist: ArtistChoice,
    progress: UpsertProgress,
    original?: ArtistChoice,
    completed = new Set<string>(),
): Promise<ArtistChoice> {
    const key = `artist:${artist.id ?? artist.localId}`;
    const input = original ? changedFields(artistInput(artist), artistInput(original)) : artistInput(artist);
    const artistId = artist.id ?? { ref: key };
    const steps: Array<ContentStep> = [];

    if (artist.id === undefined || hasChanges(input)) {
        steps.push({ operation: "saveArtist", key, id: artist.id, input });
    }

    steps.push(...artistSynonymSteps(artist, artistId, original));

    for (const resource of editedResources(artist.resources)) {
        steps.push(resourceStep(resource, resource.publishedId === undefined ? { artist: artistId } : undefined));
    }

    steps.push(...imageSteps(artist.images, { artist: artistId }));
    steps.push(...memberSteps(artist, artistId, newArtistReference(steps), false));

    await applySteps(steps, progress, false);

    await deleteContents(artistDeletions(artist), completed);

    return {
        ...artist,
        id: artist.id ?? progress.get(key)!.id,
        original: undefined,
        images: [],
        currentImages: artist.currentImages?.filter(({ id }) => !artist.removedImageIds?.includes(id)),
        removedImageIds: [],
        removedMemberIds: [],
        removedResourceIds: [],
        removedSynonymIds: [],
        synonyms: artist.synonyms?.map((synonym) => ({
            ...synonym,
            publishedId: synonym.publishedId ?? progress.get(`synonym:${synonym.id}`)?.id,
        })),
        members: artist.members?.map((member, index) => {
            const memberId = member.member?.id ?? progress.get(`artist:${member.member?.localId}`)?.id;

            return {
                ...member,
                id: member.id ?? progress.get(`artist-member:${member.key}`)?.id,
                member: member.member && { ...member.member, id: memberId },
                relevance: index + 1,
                dirty: false,
                original: { ...memberInput(member), memberId, relevance: index + 1 },
            };
        }),
        resources: artist.resources?.map((resource) => ({
            ...resource,
            publishedId: resource.publishedId ?? progress.get(`resource:${resource.id}`)?.id,
            dirty: false,
            original: { site: resource.site, link: resource.link, external_id: resource.external_id, as: resource.as },
        })),
    };
}

export async function saveArtistEditor(
    artist: ArtistChoice & { id: number },
    original: ArtistChoice,
    progress: UpsertProgress,
    completed: Set<string>,
    isSubmission: boolean,
    sources: string,
    target?: SubmissionTarget,
) {
    const entity = { artist: artist.id };
    const input = changedFields(artistInput(artist), artistInput(original));
    const steps: Array<ContentStep> = [];

    if (isSubmission || hasChanges(input)) {
        steps.push({
            operation: "saveArtist",
            key: ARTIST_EDITOR_ROOT,
            id: artist.id,
            input: isSubmission ? { ...input, submissionSources: sources.trim() } : input,
        });
    }

    steps.push(...artistSynonymSteps(artist, artist.id, original));

    for (const resource of editedResources(artist.resources)) {
        steps.push(resourceStep(resource, resource.publishedId === undefined ? entity : undefined));
    }

    steps.push(...imageSteps(artist.images, entity));
    steps.push(...memberSteps(artist, artist.id, newArtistReference(steps), isSubmission));

    await applySteps(
        target ? await appendToSubmission(steps, progress, ARTIST_EDITOR_ROOT, target) : steps,
        progress,
        isSubmission,
        ARTIST_EDITOR_ROOT,
    );

    if (isSubmission) {
        return progress.get(ARTIST_EDITOR_ROOT)?.id;
    }

    await deleteContents(artistDeletions(artist), completed);

    return artist.id;
}

export interface AnimeLinkChanges {
    addedAnimeIds: Array<number>;
    removedLinkIds: Array<number>;
}

export async function saveSeriesEditor(
    series: SeriesFormFields & { id: number },
    original: SeriesFormFields,
    links: AnimeLinkChanges,
    progress: UpsertProgress,
    completed: Set<string>,
) {
    const input = changedFields(seriesInput(series), seriesInput(original));
    const steps: Array<ContentStep> = hasChanges(input)
        ? [{ operation: "saveSeries", key: "series", id: series.id, input }]
        : [];

    for (const animeId of links.addedAnimeIds) {
        steps.push({
            operation: "saveAnimeSeries",
            key: `anime-series:${animeId}`,
            input: { animeId, seriesId: series.id },
        });
    }

    await applySteps(steps, progress, false);
    await deleteContents(
        links.removedLinkIds.map((id) => ({ kind: "animeSeries", id })),
        completed,
    );
}

export async function saveStudioEditor(
    studio: StudioFormFields & { id: number },
    original: StudioFormFields,
    links: AnimeLinkChanges,
    progress: UpsertProgress,
    completed: Set<string>,
) {
    const entity = { studio: studio.id };
    const input = changedFields(studioInput(studio), studioInput(original));
    const steps: Array<ContentStep> = hasChanges(input)
        ? [{ operation: "saveStudio", key: "studio", id: studio.id, input }]
        : [];

    for (const resource of editedResources(studio.resources)) {
        steps.push(resourceStep(resource, resource.publishedId === undefined ? entity : undefined));
    }

    steps.push(...imageSteps(studio.images, entity));

    for (const animeId of links.addedAnimeIds) {
        steps.push({
            operation: "saveAnimeStudio",
            key: `anime-studio:${animeId}`,
            input: { animeId, studioId: studio.id },
        });
    }

    // A replacement also removes the old cover, so apply explicit image removals first.
    await deleteContents(
        (studio.removedImageIds ?? []).map((id) => ({ kind: "image", id })),
        completed,
    );
    await applySteps(steps, progress, false);
    await deleteContents(
        [
            ...links.removedLinkIds.map((id): ContentDeletion => ({ kind: "animeStudio", id })),
            ...(studio.removedResourceIds ?? []).map((id): ContentDeletion => ({ kind: "resource", id })),
        ],
        completed,
    );
}
