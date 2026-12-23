import type { SubmissionType } from "@/graphql/generated/graphql";
import type { SaveOperation } from "@/lib/client/content";

export interface SubmissionSubject {
    type: SubmissionType;
    anime?: { slug?: string; title: { romaji: string | null } } | null;
    artist?: { slug?: string; name: { main: string | null } } | null;
    rootChange?: {
        animeSubmission?: { title: { romaji: string | null } } | null;
        artistSubmission?: { name: { main: string | null } } | null;
    } | null;
}

export interface SubmissionTypeDefinition {
    label: string;
    entityKey: "anime" | "artist";
    filterKey: "animeId" | "artistId";
    saveOperation: Extract<SaveOperation, "saveAnime" | "saveArtist">;
    title: (submission: SubmissionSubject) => string;
    entityHref: (slug: string) => string;
    editorHref: (slug?: string) => string | undefined;
}

export const SUBMISSION_TYPES = {
    ANIME: {
        label: "Anime",
        entityKey: "anime",
        filterKey: "animeId",
        saveOperation: "saveAnime",
        title: (submission) =>
            submission.rootChange?.animeSubmission?.title.romaji || submission.anime?.title.romaji || "Untitled anime",
        entityHref: (slug) => `/anime/${slug}`,
        editorHref: (slug) => (slug ? `/anime/${slug}/edit` : "/anime/new"),
    },
    ARTIST: {
        label: "Artist",
        entityKey: "artist",
        filterKey: "artistId",
        saveOperation: "saveArtist",
        title: (submission) =>
            submission.rootChange?.artistSubmission?.name.main || submission.artist?.name.main || "Unnamed artist",
        entityHref: (slug) => `/artist/${slug}`,
        editorHref: (slug) => slug && `/artist/${slug}/edit`,
    },
} satisfies Record<SubmissionType, SubmissionTypeDefinition>;

export const SUBMISSION_TYPE_LIST = Object.entries(SUBMISSION_TYPES) as Array<
    [SubmissionType, SubmissionTypeDefinition]
>;

type EntityKey = SubmissionTypeDefinition["entityKey"];

export function getSubmissionEntity<S extends { type: SubmissionType } & { [K in EntityKey]?: unknown }>(
    submission: S,
): S[EntityKey] | undefined {
    return submission[SUBMISSION_TYPES[submission.type].entityKey];
}

export function getSubmissionTitle(submission: SubmissionSubject) {
    return SUBMISSION_TYPES[submission.type].title(submission);
}

export function getSubmissionEditorHref(submission: SubmissionSubject & { id: number }) {
    const entity = getSubmissionEntity(submission);
    const href = SUBMISSION_TYPES[submission.type].editorHref(entity?.slug);

    return href && `${href}?submission=${submission.id}`;
}
