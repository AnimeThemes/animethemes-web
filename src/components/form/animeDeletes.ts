import type { ApolloClient, TypedDocumentNode } from "@apollo/client";

import { graphql } from "@/graphql/generated";

const animeEditorDeletes = {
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
};

export interface ContentDeletion {
    kind: keyof typeof animeEditorDeletes;
    id: number;
}

export async function applyContentDeletes(
    client: ApolloClient,
    pending: Array<ContentDeletion>,
    completed: Set<string>,
) {
    // Delete explicit child removals before cascading deletes of themes and songs.
    for (const kind of Object.keys(animeEditorDeletes) as Array<ContentDeletion["kind"]>) {
        for (const { id } of pending.filter((item) => item.kind === kind)) {
            const key = `${kind}:${id}`;

            if (completed.has(key)) {
                continue;
            }

            const mutation: TypedDocumentNode<Record<string, boolean>, { id: number }> = animeEditorDeletes[kind];

            const { data } = await client.mutate({
                mutation,
                variables: { id },
                fetchPolicy: "no-cache",
            });

            if (!data || !Object.values(data).includes(true)) {
                if (kind === "animeSeries" || kind === "animeStudio") {
                    const label = kind === "animeSeries" ? "series" : "studio";

                    throw new Error(`The server did not detach ${label} link #${id}.`);
                }

                throw new Error(`The server did not delete ${kind} #${id}.`);
            }

            completed.add(key);
        }
    }
}
