import type { ApolloClient, TypedDocumentNode } from "@apollo/client";
import type { VariablesOf } from "@graphql-typed-document-node/core";

import { applyContentDeletes } from "@/components/form/animeDeletes";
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
import { graphql } from "@/graphql/generated";
import type { SaveAnimeInput, SaveArtistInput } from "@/graphql/generated/graphql";
import { mutateWithFiles } from "@/graphql/upload";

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

const contentUpserts = {
    saveSeries: graphql(`
        mutation SaveSeries($id: Int, $input: SaveSeriesInput!) {
            saveSeries(id: $id, input: $input) {
                id
            }
        }
    `),
    saveStudio: graphql(`
        mutation SaveStudio($id: Int, $input: SaveStudioInput!) {
            saveStudio(id: $id, input: $input) {
                id
            }
        }
    `),
    saveAnime: graphql(`
        mutation SaveAnime($id: Int, $input: SaveAnimeInput!) {
            saveAnime(id: $id, input: $input) {
                id
            }
        }
    `),
    saveArtist: graphql(`
        mutation SaveArtist($id: Int, $input: SaveArtistInput!) {
            saveArtist(id: $id, input: $input) {
                id
            }
        }
    `),
    saveThemeGroup: graphql(`
        mutation SaveThemeGroup($id: Int, $input: SaveThemeGroupInput!) {
            saveThemeGroup(id: $id, input: $input) {
                id
            }
        }
    `),
    saveSong: graphql(`
        mutation SaveSong($id: Int, $input: SaveSongInput!) {
            saveSong(id: $id, input: $input) {
                id
            }
        }
    `),
    saveSongStaff: graphql(`
        mutation SaveSongStaff($id: Int, $input: SaveSongStaffInput!) {
            saveSongStaff(id: $id, input: $input) {
                id
            }
        }
    `),
    saveTheme: graphql(`
        mutation SaveTheme($id: Int, $input: SaveThemeInput!) {
            saveTheme(id: $id, input: $input) {
                id
            }
        }
    `),
    saveEntry: graphql(`
        mutation SaveEntry($id: Int, $input: SaveEntryInput!) {
            saveEntry(id: $id, input: $input) {
                id
            }
        }
    `),
    saveAnimeSeries: graphql(`
        mutation SaveAnimeSeries($id: Int, $input: SaveAnimeSeriesInput!) {
            saveAnimeSeries(id: $id, input: $input) {
                id
            }
        }
    `),
    saveAnimeStudio: graphql(`
        mutation SaveAnimeStudio($id: Int, $input: SaveAnimeStudioInput!) {
            saveAnimeStudio(id: $id, input: $input) {
                id
            }
        }
    `),
    saveSynonym: graphql(`
        mutation SaveSynonym($id: Int, $input: SaveSynonymInput!) {
            saveSynonym(id: $id, input: $input) {
                id
            }
        }
    `),
    saveArtistMember: graphql(`
        mutation SaveArtistMember($id: Int, $input: SaveArtistMemberInput!) {
            saveArtistMember(id: $id, input: $input) {
                id
            }
        }
    `),
    saveThemeStaff: graphql(`
        mutation SaveThemeStaff($id: Int, $input: SaveThemeStaffInput!) {
            saveThemeStaff(id: $id, input: $input) {
                id
            }
        }
    `),
    saveResource: graphql(`
        mutation SaveResource($id: Int, $input: SaveResourceInput!) {
            saveResource(id: $id, input: $input) {
                id
            }
        }
    `),
};

const deleteArtistMemberMutation = graphql(`
    mutation DeleteArtistMember($id: Int!) {
        deleteArtistMember(id: $id)
    }
`);

const uploadImageMutation = graphql(`
    mutation UploadImage($input: UploadImageInput!, $file: Upload!) {
        uploadImage(input: $input, file: $file) {
            id
        }
    }
`);

export type ContentSaveOperation = keyof typeof contentUpserts;
type SaveOperation = ContentSaveOperation;
type Operation = SaveOperation | "uploadImage";
type InputFor<K extends SaveOperation> = VariablesOf<(typeof contentUpserts)[K]>["input"];

type EntityReference = number | { ref: string };
type WithReferences<T> = T extends number
    ? EntityReference
    : T extends object
      ? {
            [K in keyof T]: WithReferences<T[K]>;
        }
      : T;

type ImageOwner = { anime: EntityReference } | { artist: EntityReference } | { studio: EntityReference };

export interface ImageUpsert {
    operation: "uploadImage";
    key: string;
    id?: undefined;
    input: { entity: ImageOwner };
    file: File;
}

export type ContentUpsert =
    | {
          [K in SaveOperation]: { operation: K; key: string; id?: number; input: WithReferences<InputFor<K>> };
      }[SaveOperation]
    | ImageUpsert;

export interface AnimeTarget {
    id: number;
    draft: AnimeDraft;
    images?: Array<CurrentImage>;
}

function animeInput(anime: AnimeFormFields): SaveAnimeInput {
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

function artistInput(artist: Pick<ArtistChoice, "name" | "slug">): SaveArtistInput {
    return {
        name: { main: artist.name.main.trim(), native: artist.name.native?.trim() },
        slug: artist.slug.trim(),
    };
}

const groupInput = (group: GroupChoice) => ({ name: group.name.trim(), slug: group.slug.trim() });
const songInput = (song: SongChoice) => ({
    title: { romaji: song.title.romaji?.trim(), native: song.title.native?.trim() },
});

const publishedInputs = {
    saveThemeGroup: groupInput,
    saveSong: songInput,
};

type PublishedOperation = keyof typeof publishedInputs;
type PublishedChoices = {
    [K in PublishedOperation]: Parameters<(typeof publishedInputs)[K]>[0];
};

export async function savePublishedChoice<K extends PublishedOperation>(
    client: ApolloClient,
    operation: K,
    choice: PublishedChoices[K],
    original?: PublishedChoices[K],
): Promise<PublishedChoices[K]> {
    const toInput = publishedInputs[operation] as (value: PublishedChoices[K]) => object;
    const id = choice.id;
    const input = id !== undefined && original ? changedFields(toInput(choice), toInput(original)) : toInput(choice);

    if (id !== undefined && !Object.keys(input).length) {
        return choice;
    }

    const { data } = await client.mutate({
        mutation: contentUpserts[operation] as TypedDocumentNode<SaveResult, SaveVariables>,
        variables: { id, input },
    });

    const saved = data?.[operation];

    if (saved?.id === undefined) {
        throw new Error("The server did not return the saved record ID.");
    }

    return { ...choice, id: saved.id };
}

type ResourceOwner =
    | { anime: EntityReference }
    | { studio: EntityReference }
    | { artist: EntityReference }
    | { song: EntityReference }
    | { entry: EntityReference };

function resourceInput(resource: Pick<ResourceFormFields, "link" | "site" | "external_id" | "as">) {
    return {
        link: resource.link?.trim(),
        site: resource.site,
        externalId: resource.external_id,
        as: resource.as?.trim(),
    };
}

function resourceStep(resource: ResourceFormFields, entity?: ResourceOwner): ContentUpsert {
    if (!resource.site || !resource.link?.trim()) {
        throw new Error("Select a site and enter a link for each resource.");
    }

    const fields = resourceInput(resource);
    const patch = resource.original ? changedFields(fields, resourceInput(resource.original)) : fields;

    return {
        operation: "saveResource",
        key: `resource:${resource.id}`,
        id: resource.publishedId,
        input: { ...patch, entity },
    };
}

function imageSteps(images: Array<ImageUploadFields> = [], entity: ImageOwner): Array<ImageUpsert> {
    return images.map((image) => ({
        operation: "uploadImage",
        key: `image:${image.id}`,
        input: { entity },
        file: image.file,
    }));
}

function memberInput(member: Pick<ArtistMemberFields, "alias" | "as" | "notes">, relevance?: number) {
    return {
        alias: member.alias?.trim() || null,
        as: member.as?.trim() || null,
        notes: member.notes?.trim() || null,
        relevance,
    };
}

function memberSteps(
    artist: ArtistChoice,
    artistId: EntityReference,
    memberRef: (member: ArtistChoice) => EntityReference,
    keepReferences: boolean,
): Array<ContentUpsert> {
    const steps: Array<ContentUpsert> = [];

    for (const [index, member] of (artist.members ?? []).entries()) {
        if (!member.member) {
            throw new Error(`Select an artist for every member of ${artist.name.main}.`);
        }

        const relevance = index + 1;

        if (member.id !== undefined && !member.dirty && member.original?.relevance === relevance) {
            continue;
        }

        const memberId = memberRef(member.member);
        const fields = { ...memberInput(member, relevance), memberId };
        const patch =
            member.id !== undefined && member.original
                ? changedFields(fields, {
                      ...memberInput(member.original, member.original.relevance),
                      memberId: member.original.memberId,
                  })
                : fields;

        if (member.id !== undefined && !Object.keys(patch).length) {
            continue;
        }

        steps.push({
            operation: "saveArtistMember",
            key: `artist-member:${member.key}`,
            id: member.id,
            input: {
                ...patch,
                ...(keepReferences ? { memberId } : {}),
                artistId: member.id === undefined || keepReferences ? artistId : undefined,
            },
        } as ContentUpsert);
    }

    return steps;
}

function editedResources(resources: Array<ResourceFormFields> = []) {
    return resources.filter(
        (resource) =>
            resource.publishedId === undefined ||
            (resource.dirty &&
                (!resource.original ||
                    Object.keys(changedFields(resourceInput(resource), resourceInput(resource.original))).length > 0)),
    );
}

function buildSteps(
    draft: AnimeDraft,
    publishedAnimeId?: number,
    isSubmission = false,
    submissionSources = "",
): Array<ContentUpsert> {
    const { anime, themes, synonyms, resources, series, studios, images = [] } = draft;

    const steps = new Map<string, ContentUpsert>();

    function add(step: ContentUpsert): EntityReference {
        steps.set(step.key, step);

        return { ref: step.key };
    }

    const visitedArtists = new Set<string>();

    function artistRef(artist: ArtistChoice): EntityReference {
        const visitKey = String(artist.id ?? artist.localId);
        const firstVisit = !visitedArtists.has(visitKey);
        visitedArtists.add(visitKey);

        if (isSubmission && artist.id !== undefined) {
            if (firstVisit) {
                imageSteps(artist.images, { artist: artist.id }).forEach(add);
                memberSteps(artist, artist.id, artistRef, true).forEach(add);
            }

            return artist.id;
        }

        const resources = editedResources(artist.resources);

        const input = artist.original
            ? changedFields(artistInput(artist), artistInput(artist.original))
            : artistInput(artist);

        const artistId =
            artist.id !== undefined && (!artist.original || !Object.keys(input).length)
                ? artist.id
                : add({
                      operation: "saveArtist",
                      key: `artist:${artist.id ?? artist.localId}`,
                      id: artist.id,
                      input,
                  });

        for (const resource of resources) {
            add(resourceStep(resource, { artist: artistId }));
        }

        if (firstVisit) {
            imageSteps(artist.images, { artist: artistId }).forEach(add);
            memberSteps(artist, artistId, artistRef, isSubmission).forEach(add);
        }

        return artistId;
    }

    const animeId = add({
        operation: "saveAnime",
        key: "anime",
        id: publishedAnimeId,
        input: {
            ...animeInput(anime),
            ...(isSubmission ? { submissionSources: submissionSources.trim() } : {}),
        },
    });

    imageSteps(images, { anime: animeId }).forEach(add);

    for (const synonym of synonyms) {
        if (!synonym.text.trim()) {
            throw new Error("Enter text for each synonym.");
        }

        add({
            operation: "saveSynonym",
            key: `synonym:${synonym.id}`,
            id: synonym.publishedId,
            input: {
                entity: {
                    anime: animeId,
                },
                text: synonym.text.trim(),
                language: synonym.language?.trim(),
            },
        });
    }

    for (const resource of resources) {
        add(resourceStep(resource, { anime: animeId }));
    }

    for (const { id, linkId, entity } of series) {
        const toInput = ({ slug, title }: SeriesFormFields) => ({
            slug: slug.trim(),
            title: { romaji: title.romaji.trim() },
        });

        const full = toInput(entity);

        const input = entity.original && linkId === undefined ? changedFields(full, toInput(entity.original)) : full;

        const seriesId =
            entity.id !== undefined &&
            (isSubmission || (linkId === undefined && (!entity.dirty || !Object.keys(input).length)))
                ? entity.id
                : add({
                      operation: "saveSeries",
                      key: `series:${id}`,
                      id: entity.id,
                      input,
                  });

        add({ operation: "saveAnimeSeries", key: `anime-series:${id}`, id: linkId, input: { animeId, seriesId } });
    }

    for (const { id, linkId, entity } of studios) {
        const toInput = ({ slug, name }: StudioFormFields) => ({ slug: slug.trim(), name: name.trim() });

        const full = toInput(entity);

        const input = entity.original && linkId === undefined ? changedFields(full, toInput(entity.original)) : full;

        const studioId =
            entity.id !== undefined &&
            (isSubmission || (linkId === undefined && (!entity.dirty || !Object.keys(input).length)))
                ? entity.id
                : add({
                      operation: "saveStudio",
                      key: `studio:${id}`,
                      id: entity.id,
                      input,
                  });

        add({ operation: "saveAnimeStudio", key: `anime-studio:${id}`, id: linkId, input: { animeId, studioId } });

        for (const resource of isSubmission && entity.id !== undefined ? [] : editedResources(entity.resources)) {
            add(resourceStep(resource, { studio: studioId }));
        }

        imageSteps(entity.images, { studio: studioId }).forEach(add);
    }

    for (const theme of themes) {
        if (!theme.type || !theme.slug.trim()) {
            throw new Error("Select a type and enter a slug for each theme.");
        }
        const { group, song } = theme;

        const groupId =
            group?.id ??
            (group
                ? add({
                      operation: "saveThemeGroup",
                      key: `group:${group.localId}`,
                      input: groupInput(group),
                  })
                : null);

        let songId: EntityReference | null = song?.id ?? null;

        if (song) {
            const input = song.original
                ? changedFields(songInput(song), songInput({ ...song, title: song.original.title }))
                : songInput(song);

            if (song.id === undefined || (song.original && Object.keys(input).length)) {
                songId = add({ operation: "saveSong", key: `song:${song.id ?? song.localId}`, id: song.id, input });
            }
        }

        if (song && songId !== null) {
            for (const resource of editedResources(song.resources)) {
                add(resourceStep(resource, { song: songId }));
            }

            const updateOrder = song.staffOrderChanged || song.staff.some((staff) => staff.id === undefined);

            for (const [index, staff] of song.staff.entries()) {
                if (!staff.artist) throw new Error(`Select an artist for every staff credit in ${theme.slug}.`);
                const relevance = updateOrder ? index + 1 : staff.relevance;
                const hasEditedArtist = staff.artist?.original || staff.member?.original;

                if (staff.id !== undefined && !staff.dirty && !hasEditedArtist && relevance === staff.relevance) {
                    continue;
                }

                const fields = {
                    artistId: staff.artist ? artistRef(staff.artist) : undefined,
                    memberId: staff.member ? artistRef(staff.member) : null,
                    alias: staff.alias?.trim(),
                    as: staff.as?.trim(),
                    memberAlias: staff.member ? staff.memberAlias?.trim() || null : null,
                    memberAs: staff.member ? staff.memberAs?.trim() || null : null,
                    role: staff.role.trim(),
                    relevance,
                };

                const original = staff.original;

                const patch = original
                    ? changedFields(fields, {
                          artistId: original.artist?.id,
                          memberId: original.member?.id ?? null,
                          alias: original.alias?.trim(),
                          as: original.as?.trim(),
                          memberAlias: original.member ? original.memberAlias?.trim() || null : null,
                          memberAs: original.member ? original.memberAs?.trim() || null : null,
                          role: original.role.trim(),
                          relevance: original.relevance,
                      })
                    : fields;

                if (!Object.keys(patch).length) {
                    continue;
                }

                add({
                    operation: "saveSongStaff",
                    key: `staff:${staff.key}`,
                    id: staff.id,
                    input: {
                        ...patch,
                        songId: staff.id === undefined || isSubmission ? songId : undefined,
                    },
                });
            }
        }

        const themeId = add({
            operation: "saveTheme",
            key: `theme:${theme.key}`,
            id: theme.id,
            input: {
                animeId,
                groupId,
                songId,
                type: theme.type,
                sequence: theme.sequence,
                slug: theme.slug.trim(),
            },
        });

        for (const [index, staff] of (theme.staff ?? []).entries()) {
            if (!staff.artist || !staff.role.trim()) {
                throw new Error(`Select an artist and enter a role for every staff credit in ${theme.slug}.`);
            }

            const relevance = index + 1;

            if (staff.id !== undefined && !staff.dirty && staff.original?.relevance === relevance) {
                continue;
            }

            const artistId = artistRef(staff.artist);
            const fields = { role: staff.role.trim(), alias: staff.alias?.trim() || null, relevance, artistId };
            const original = staff.original;
            const patch =
                staff.id !== undefined && original
                    ? changedFields(fields, {
                          role: original.role.trim(),
                          alias: original.alias?.trim() || null,
                          relevance: original.relevance,
                          artistId: original.artistId,
                      })
                    : fields;

            if (staff.id !== undefined && !Object.keys(patch).length) {
                continue;
            }

            add({
                operation: "saveThemeStaff",
                key: `theme-staff:${staff.key}`,
                id: staff.id,
                input: {
                    ...patch,
                    ...(isSubmission ? { artistId } : {}),
                    themeId: staff.id === undefined || isSubmission ? themeId : undefined,
                },
            } as ContentUpsert);
        }

        for (const entry of theme.entries) {
            if (entry.version == null) throw new Error(`Enter a version for every entry in ${theme.slug}.`);
            const entryId = add({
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
                add(resourceStep(resource, { entry: entryId }));
            }
        }
    }

    return [...steps.values()];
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

const submissionParent: Partial<Record<Operation, string>> = {
    saveTheme: "animeId",
    saveEntry: "themeId",
    saveSongStaff: "songId",
    saveSynonym: "entity",
    saveResource: "entity",
    uploadImage: "entity",
    saveArtistMember: "artistId",
    saveThemeStaff: "themeId",
};

export function buildAnimeUpserts(
    draft: AnimeDraft,
    target?: AnimeTarget,
    isSubmission = false,
    submissionSources = "",
): Array<ContentUpsert> {
    const steps = buildSteps(draft, target?.id, isSubmission, submissionSources);

    if (!target) {
        return steps;
    }

    const originals = new Map(buildSteps(target.draft, target.id, isSubmission).map((step) => [step.key, step]));
    const patches = new Map<string, object>();

    for (const step of steps) {
        const original = originals.get(step.key);

        if (!original || step.id !== original.id) {
            patches.set(step.key, step.input);

            continue;
        }

        const patch = changedFields(step.input, original.input);

        if (step.operation === "saveAnime" || Object.keys(patch).length) {
            patches.set(step.key, patch);
        }
    }

    const publishedReferences = new Map(
        steps.flatMap((step) =>
            step.id !== undefined && !patches.has(step.key) ? [[step.key, step.id] as const] : [],
        ),
    );

    function restorePublishedIds(input: object): object {
        return Object.fromEntries(
            Object.entries(input).map(([key, value]) => {
                if (value === null || typeof value !== "object") {
                    return [key, value];
                }

                if ("ref" in value) {
                    return [key, publishedReferences.get(value.ref) ?? value];
                }

                return [key, restorePublishedIds(value)];
            }),
        );
    }

    return steps.flatMap((step) => {
        let patch = patches.get(step.key);

        if (isSubmission) {
            const parent = submissionParent[step.operation];

            if (patch && parent) {
                patch = { ...patch, [parent]: Object.fromEntries(Object.entries(step.input))[parent] };
            }
        }

        return patch ? [{ ...step, input: restorePublishedIds(patch) } as ContentUpsert] : [];
    });
}

type SaveResult = Record<string, { id: number }>;
type SaveVariables = { id?: number; input: object };

export async function saveContentRecord(
    client: ApolloClient,
    operation: ContentSaveOperation,
    id: number | undefined,
    input: object,
) {
    const { data } = await client.mutate({
        mutation: contentUpserts[operation] as TypedDocumentNode<SaveResult, SaveVariables>,
        variables: { id, input },
        fetchPolicy: "no-cache",
    });

    const saved = data?.[operation];

    if (saved?.id === undefined) throw new Error("The server did not return an ID.");

    return saved.id;
}

export async function uploadImageRecord(input: object, file: File) {
    const data = await mutateWithFiles(uploadImageMutation, {
        input: input as VariablesOf<typeof uploadImageMutation>["input"],
        file,
    });

    return data.uploadImage.id;
}

export type UpsertProgress = Map<string, { id: number; publishedId?: number; input: string }>;

const submissionFields: Partial<Record<string, string>> = {
    artistId: "artistSubmissionId",
    groupId: "groupSubmissionId",
    memberId: "memberSubmissionId",
    seriesId: "seriesSubmissionId",
    songId: "songSubmissionId",
    studioId: "studioSubmissionId",
    themeId: "themeSubmissionId",
};

const submissionComparisons = new Set<Operation>([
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
]);

export async function applyAnimeUpserts(
    client: ApolloClient,
    steps: Array<ContentUpsert>,
    progress: UpsertProgress,
    isSubmission: boolean,
) {
    await applyUpserts(client, steps, progress, isSubmission);

    const anime = progress.get("anime");

    if (!anime) {
        throw new Error("The anime was not saved.");
    }

    return { id: anime.id, isSubmission };
}

async function applyUpserts(
    client: ApolloClient,
    steps: Array<ContentUpsert>,
    progress: UpsertProgress,
    isSubmission: boolean,
    rootKey = "anime",
) {
    function resolve(input: object): object {
        return Object.fromEntries(
            Object.entries(input).flatMap(([key, value]) => {
                if (value === null || typeof value !== "object") {
                    return [[key, value]];
                }

                if (isSubmission && key === "entity") {
                    const [owner, reference] = Object.entries(value)[0];

                    if (
                        reference &&
                        typeof reference === "object" &&
                        "ref" in reference &&
                        typeof reference.ref === "string"
                    ) {
                        const saved = progress.get(reference.ref);

                        if (!saved) {
                            throw new Error(`Missing result for ${reference.ref}.`);
                        }

                        return saved.publishedId === undefined
                            ? [["submissionEntity", { [owner]: saved.id }]]
                            : [
                                  ["entity", { [owner]: saved.publishedId }],
                                  ["submissionEntity", { [owner]: saved.id }],
                              ];
                    }
                }

                if (!("ref" in value)) {
                    return [[key, resolve(value)]];
                }

                const saved = progress.get(value.ref);

                if (!saved) {
                    throw new Error(`Missing result for ${value.ref}.`);
                }

                if (!isSubmission) {
                    return [[key, saved.id]];
                }

                // The anime mutation returns the submission ID. The root ID is
                // provided separately, while animeId stays a published reference.
                if (key === "animeId") {
                    return saved.publishedId === undefined ? [] : [[key, saved.publishedId]];
                }

                const field = submissionFields[key];

                if (!field) {
                    throw new Error("The GraphQL schema does not support this relation in a submission.");
                }

                // The mutation returns a submission row ID. An edited entity can
                // also have a published ID, so keep both references available.
                return saved.publishedId === undefined
                    ? [[field, saved.id]]
                    : [
                          [key, saved.publishedId],
                          [field, saved.id],
                      ];
            }),
        );
    }

    for (const step of steps) {
        try {
            const resolved = resolve(step.input);
            const needsSubmissionId = isSubmission && submissionComparisons.has(step.operation);
            const submissionId = needsSubmissionId ? progress.get(rootKey)?.id : undefined;

            if (needsSubmissionId && submissionId === undefined) {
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
                    ? await uploadImageRecord(input, step.file)
                    : await saveContentRecord(client, step.operation, id, input);

            progress.set(step.key, { id: savedId, publishedId: step.id, input: fingerprint });
        } catch (error) {
            const message = error instanceof Error ? error.message : "The server rejected the change.";

            throw new Error(`${step.operation}: ${message}`);
        }
    }
}

export async function savePublishedArtist(
    client: ApolloClient,
    artist: ArtistChoice,
    progress: UpsertProgress,
    original?: ArtistChoice,
): Promise<ArtistChoice> {
    const key = `artist:${artist.id ?? artist.localId}`;
    const input = original ? changedFields(artistInput(artist), artistInput(original)) : artistInput(artist);
    const steps: Array<ContentUpsert> = [];

    if (artist.id === undefined || Object.keys(input).length) {
        steps.push({ operation: "saveArtist", key, id: artist.id, input });
    }

    for (const resource of editedResources(artist.resources)) {
        steps.push(
            resourceStep(
                resource,
                resource.publishedId === undefined ? { artist: artist.id ?? { ref: key } } : undefined,
            ),
        );
    }

    steps.push(...imageSteps(artist.images, { artist: artist.id ?? { ref: key } }));

    const memberRef = (member: ArtistChoice): EntityReference => {
        if (member.id !== undefined) {
            return member.id;
        }

        const memberKey = `artist:${member.localId}`;

        if (!steps.some((step) => step.key === memberKey)) {
            steps.push({ operation: "saveArtist", key: memberKey, input: artistInput(member) });
        }

        return { ref: memberKey };
    };

    const members = memberSteps(artist, artist.id ?? { ref: key }, memberRef, false);
    steps.push(...members);

    await applyUpserts(client, steps, progress, false);

    for (const id of artist.removedMemberIds ?? []) {
        await client.mutate({ mutation: deleteArtistMemberMutation, variables: { id } });
    }

    return {
        ...artist,
        id: artist.id ?? progress.get(key)!.id,
        original: undefined,
        images: [],
        removedMemberIds: [],
        members: artist.members?.map((member, index) => {
            const memberId = member.member?.id ?? progress.get(`artist:${member.member?.localId}`)?.id;
            const original = { ...memberInput(member), memberId, relevance: index + 1 };

            return {
                ...member,
                id: member.id ?? progress.get(`artist-member:${member.key}`)?.id,
                member: member.member && { ...member.member, id: memberId },
                relevance: index + 1,
                dirty: false,
                original,
            };
        }),
        resources: artist.resources?.map((resource) => ({
            ...resource,
            publishedId: resource.publishedId ?? progress.get(`resource:${resource.id}`)?.id,
            dirty: false,
            original: {
                site: resource.site,
                link: resource.link,
                external_id: resource.external_id,
                as: resource.as,
            },
        })),
    };
}

export const ARTIST_EDITOR_ROOT = "artist-root";

function artistEditorInput(artist: Pick<ArtistChoice, "name" | "slug" | "information">) {
    return { ...artistInput(artist), information: artist.information?.trim() || null };
}

function synonymInput(synonym: Pick<SynonymsFormFields, "text" | "language">) {
    return { text: synonym.text.trim(), language: synonym.language?.trim() || null };
}

/**
 * Saves the edit of a published artist. Moderators publish directly; everyone else creates a
 * submission rooted on the artist that carries every change.
 */
export async function saveArtistEditor(
    client: ApolloClient,
    artist: ArtistChoice & { id: number },
    original: ArtistChoice,
    progress: UpsertProgress,
    isSubmission: boolean,
    submissionSources = "",
) {
    const steps: Array<ContentUpsert> = [];
    const entity = { artist: artist.id };
    const input = changedFields(artistEditorInput(artist), artistEditorInput(original));

    if (isSubmission || Object.keys(input).length) {
        steps.push({
            operation: "saveArtist",
            key: ARTIST_EDITOR_ROOT,
            id: artist.id,
            input: isSubmission ? { ...input, submissionSources: submissionSources.trim() } : input,
        });
    }

    const originalSynonyms = new Map(
        (original.synonyms ?? []).flatMap((synonym) =>
            synonym.publishedId === undefined ? [] : [[synonym.publishedId, synonymInput(synonym)] as const],
        ),
    );

    for (const synonym of artist.synonyms ?? []) {
        if (!synonym.text.trim()) {
            throw new Error("Enter text for each synonym.");
        }

        const fields = synonymInput(synonym);
        const previous = synonym.publishedId === undefined ? undefined : originalSynonyms.get(synonym.publishedId);
        const patch = previous ? changedFields(fields, previous) : { ...fields, entity };

        if (previous && !Object.keys(patch).length) {
            continue;
        }

        steps.push({ operation: "saveSynonym", key: `synonym:${synonym.id}`, id: synonym.publishedId, input: patch });
    }

    for (const resource of editedResources(artist.resources)) {
        steps.push(resourceStep(resource, resource.publishedId === undefined ? entity : undefined));
    }

    steps.push(...imageSteps(artist.images, entity));

    const memberRef = (member: ArtistChoice): EntityReference => {
        if (member.id !== undefined) {
            return member.id;
        }

        const memberKey = `artist:${member.localId}`;

        if (!steps.some((step) => step.key === memberKey)) {
            steps.push({ operation: "saveArtist", key: memberKey, input: artistInput(member) });
        }

        return { ref: memberKey };
    };

    steps.push(...memberSteps(artist, artist.id, memberRef, isSubmission));

    await applyUpserts(client, steps, progress, isSubmission, ARTIST_EDITOR_ROOT);

    if (!isSubmission) {
        for (const id of artist.removedMemberIds ?? []) {
            await client.mutate({ mutation: deleteArtistMemberMutation, variables: { id } });
        }
    }

    return isSubmission ? progress.get(ARTIST_EDITOR_ROOT)?.id : artist.id;
}

export interface AnimeLinkChanges {
    addedAnimeIds: Array<number>;
    removedLinkIds: Array<number>;
}

function seriesInput(series: SeriesFormFields) {
    return { title: { romaji: series.title.romaji.trim() }, slug: series.slug.trim() };
}

function studioInput(studio: Pick<StudioFormFields, "name" | "slug">) {
    return { name: studio.name.trim(), slug: studio.slug.trim() };
}

export async function saveSeriesEditor(
    client: ApolloClient,
    series: SeriesFormFields & { id: number },
    original: SeriesFormFields,
    links: AnimeLinkChanges,
    progress: UpsertProgress,
    completed: Set<string>,
) {
    const steps: Array<ContentUpsert> = [];
    const input = changedFields(seriesInput(series), seriesInput(original));

    if (Object.keys(input).length) {
        steps.push({ operation: "saveSeries", key: "series", id: series.id, input });
    }

    for (const animeId of links.addedAnimeIds) {
        steps.push({
            operation: "saveAnimeSeries",
            key: `anime-series:${animeId}`,
            input: { animeId, seriesId: series.id },
        });
    }

    await applyUpserts(client, steps, progress, false);
    await applyContentDeletes(
        client,
        links.removedLinkIds.map((id) => ({ kind: "animeSeries" as const, id })),
        completed,
    );
}

export async function saveStudioEditor(
    client: ApolloClient,
    studio: StudioFormFields & { id: number },
    original: StudioFormFields,
    links: AnimeLinkChanges,
    progress: UpsertProgress,
    completed: Set<string>,
) {
    const steps: Array<ContentUpsert> = [];
    const entity = { studio: studio.id };
    const input = changedFields(studioInput(studio), studioInput(original));

    if (Object.keys(input).length) {
        steps.push({ operation: "saveStudio", key: "studio", id: studio.id, input });
    }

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

    await applyUpserts(client, steps, progress, false);
    await applyContentDeletes(
        client,
        [
            ...links.removedLinkIds.map((id) => ({ kind: "animeStudio" as const, id })),
            ...(studio.removedResourceIds ?? []).map((id) => ({ kind: "resource" as const, id })),
        ],
        completed,
    );
}
