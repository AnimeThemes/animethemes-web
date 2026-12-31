import type { TypedDocumentNode } from "@apollo/client";
import type { VariablesOf } from "@graphql-typed-document-node/core";

import { client } from "@/graphql/client";
import { graphql } from "@/graphql/generated";
import { mutateWithFiles } from "@/graphql/upload";

const SAVE_MUTATIONS = {
    saveAnime: graphql(`
        mutation SaveAnime($id: Int, $input: SaveAnimeInput!) {
            saveAnime(id: $id, input: $input) {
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
    saveArtist: graphql(`
        mutation SaveArtist($id: Int, $input: SaveArtistInput!) {
            saveArtist(id: $id, input: $input) {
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
    saveEntry: graphql(`
        mutation SaveEntry($id: Int, $input: SaveEntryInput!) {
            saveEntry(id: $id, input: $input) {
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
    saveSeries: graphql(`
        mutation SaveSeries($id: Int, $input: SaveSeriesInput!) {
            saveSeries(id: $id, input: $input) {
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
    saveStudio: graphql(`
        mutation SaveStudio($id: Int, $input: SaveStudioInput!) {
            saveStudio(id: $id, input: $input) {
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
    saveTheme: graphql(`
        mutation SaveTheme($id: Int, $input: SaveThemeInput!) {
            saveTheme(id: $id, input: $input) {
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
    saveThemeStaff: graphql(`
        mutation SaveThemeStaff($id: Int, $input: SaveThemeStaffInput!) {
            saveThemeStaff(id: $id, input: $input) {
                id
            }
        }
    `),
};

const DELETE_MUTATIONS = {
    image: graphql(`
        mutation DeleteImage($id: Int!) {
            deleteImage(id: $id)
        }
    `),
    artistMember: graphql(`
        mutation DeleteArtistMember($id: Int!) {
            deleteArtistMember(id: $id)
        }
    `),
    themeStaff: graphql(`
        mutation DeleteThemeStaff($id: Int!) {
            deleteThemeStaff(id: $id)
        }
    `),
    entry: graphql(`
        mutation DeleteEntry($id: Int!) {
            deleteEntry(id: $id)
        }
    `),
    theme: graphql(`
        mutation DeleteTheme($id: Int!) {
            deleteTheme(id: $id)
        }
    `),
    synonym: graphql(`
        mutation DeleteSynonym($id: Int!) {
            deleteSynonym(id: $id)
        }
    `),
    resource: graphql(`
        mutation DeleteResource($id: Int!) {
            deleteResource(id: $id)
        }
    `),
    songStaff: graphql(`
        mutation DeleteSongStaff($id: Int!) {
            deleteSongStaff(id: $id)
        }
    `),
    song: graphql(`
        mutation DeleteSong($id: Int!) {
            deleteSong(id: $id)
        }
    `),
    animeSeries: graphql(`
        mutation DetachAnimeSeries($id: Int!) {
            deleteAnimeSeries(id: $id)
        }
    `),
    animeStudio: graphql(`
        mutation DetachAnimeStudio($id: Int!) {
            deleteAnimeStudio(id: $id)
        }
    `),
    anime: graphql(`
        mutation DeleteAnime($id: Int!) {
            deleteAnime(id: $id)
        }
    `),
    artist: graphql(`
        mutation DeleteArtist($id: Int!) {
            deleteArtist(id: $id)
        }
    `),
    series: graphql(`
        mutation DeleteSeries($id: Int!) {
            deleteSeries(id: $id)
        }
    `),
    studio: graphql(`
        mutation DeleteStudio($id: Int!) {
            deleteStudio(id: $id)
        }
    `),
};

const UPLOAD_IMAGE_MUTATION = graphql(`
    mutation UploadImage($input: UploadImageInput!, $file: Upload!) {
        uploadImage(input: $input, file: $file) {
            id
        }
    }
`);

const DELETE_SUBMISSION_CHANGE_MUTATION = graphql(`
    mutation DeleteSubmissionChange($id: Int!) {
        deleteSubmissionChange(id: $id)
    }
`);

const REVIEW_SUBMISSION_CHANGE_MUTATION = graphql(`
    mutation ReviewSubmissionChange($id: Int!, $status: SubmissionChangeStatus!) {
        reviewSubmissionChange(id: $id, status: $status)
    }
`);

export type SaveOperation = keyof typeof SAVE_MUTATIONS;
export type ReviewSubmissionChangeInput = VariablesOf<typeof REVIEW_SUBMISSION_CHANGE_MUTATION>;
export type SaveInput<K extends SaveOperation> = VariablesOf<(typeof SAVE_MUTATIONS)[K]>["input"];
export type DeletableKind = keyof typeof DELETE_MUTATIONS;
export type UploadImageInput = VariablesOf<typeof UPLOAD_IMAGE_MUTATION>["input"];

export interface ContentDeletion {
    kind: DeletableKind;
    id: number;
}

export async function saveContent(operation: SaveOperation, id: number | undefined, input: object) {
    const mutation = SAVE_MUTATIONS[operation] as TypedDocumentNode<
        Record<string, { id: number }>,
        { id?: number; input: object }
    >;
    const { data } = await client.mutate({ mutation, variables: { id, input }, fetchPolicy: "no-cache" });
    const saved = data?.[operation];

    if (saved?.id === undefined) {
        throw new Error("The server did not return an ID.");
    }

    return saved.id;
}

export async function uploadImage(input: UploadImageInput, file: File) {
    const data = await mutateWithFiles(UPLOAD_IMAGE_MUTATION, { input, file });

    return data.uploadImage.id;
}

export async function deleteContent(kind: DeletableKind, id: number) {
    const mutation: TypedDocumentNode<Record<string, boolean>, { id: number }> = DELETE_MUTATIONS[kind];
    const { data } = await client.mutate({ mutation, variables: { id }, fetchPolicy: "no-cache" });

    if (!data || !Object.values(data).includes(true)) {
        throw new Error(`The server did not delete ${kind} #${id}.`);
    }
}

export async function deleteSubmissionChange(id: number) {
    const { data } = await client.mutate({
        mutation: DELETE_SUBMISSION_CHANGE_MUTATION,
        variables: { id },
        fetchPolicy: "no-cache",
    });

    if (!data?.deleteSubmissionChange) {
        throw new Error(`The server did not remove change #${id}.`);
    }
}

export async function reviewSubmissionChange(variables: ReviewSubmissionChangeInput) {
    const { data } = await client.mutate({
        mutation: REVIEW_SUBMISSION_CHANGE_MUTATION,
        variables,
        fetchPolicy: "no-cache",
    });

    if (!data?.reviewSubmissionChange) {
        throw new Error(`The server did not review change #${variables.id}.`);
    }
}

export async function deleteContents(pending: Array<ContentDeletion>, completed: Set<string>) {
    for (const kind of Object.keys(DELETE_MUTATIONS) as Array<DeletableKind>) {
        for (const { id } of pending.filter((item) => item.kind === kind)) {
            const key = `${kind}:${id}`;

            if (!completed.has(key)) {
                await deleteContent(kind, id);
                completed.add(key);
            }
        }
    }
}
