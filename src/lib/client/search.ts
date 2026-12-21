import { client } from "@/graphql/client";
import { graphql } from "@/graphql/generated";

const SEARCH_ANIME_QUERY = graphql(`
    query EditorSearchAnime($search: String!) {
        search(search: $search) {
            anime {
                data {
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
`);

const SEARCH_ARTISTS_QUERY = graphql(`
    query EditorSearchArtists($search: String!) {
        search(search: $search) {
            artists {
                data {
                    ...ArtistFormArtist
                }
            }
        }
    }
`);

const SEARCH_SONGS_QUERY = graphql(`
    query EditorSearchSongs($search: String!) {
        search(search: $search) {
            songs {
                data {
                    ...SongFormSong
                }
            }
        }
    }
`);

const SEARCH_GROUPS_QUERY = graphql(`
    query EditorSearchGroups($search: String!) {
        search(search: $search) {
            groups {
                data {
                    id
                    name
                    slug
                }
            }
        }
    }
`);

const SEARCH_SERIES_QUERY = graphql(`
    query EditorSearchSeries($search: String!) {
        search(search: $search) {
            series {
                data {
                    id
                    slug
                    title {
                        romaji
                    }
                }
            }
        }
    }
`);

const SEARCH_STUDIOS_QUERY = graphql(`
    query EditorSearchStudios($search: String!) {
        search(search: $search) {
            studios {
                data {
                    ...StudioSummaryCardStudio
                    id
                    slug
                    name
                }
            }
        }
    }
`);

const SEARCH_VIDEOS_QUERY = graphql(`
    query EditorSearchVideos($search: String!) {
        search(search: $search) {
            videos {
                data {
                    id
                    basename
                    tags
                    ...VideoSummaryCardVideo
                    entries {
                        edges {
                            id
                            node {
                                id
                                ...VideoSummaryCardEntry
                                theme {
                                    ...VideoSummaryCardTheme
                                }
                            }
                        }
                    }
                }
            }
        }
    }
`);

export async function searchAnime(search: string) {
    const { data } = await client.query({ query: SEARCH_ANIME_QUERY, variables: { search }, fetchPolicy: "no-cache" });

    return data?.search.anime.data ?? [];
}

export async function searchArtists(search: string) {
    const { data } = await client.query({
        query: SEARCH_ARTISTS_QUERY,
        variables: { search },
        fetchPolicy: "no-cache",
    });

    return data?.search.artists.data ?? [];
}

export async function searchSongs(search: string) {
    const { data } = await client.query({ query: SEARCH_SONGS_QUERY, variables: { search }, fetchPolicy: "no-cache" });

    return data?.search.songs.data ?? [];
}

export async function searchGroups(search: string) {
    const { data } = await client.query({ query: SEARCH_GROUPS_QUERY, variables: { search }, fetchPolicy: "no-cache" });

    return data?.search.groups.data ?? [];
}

export async function searchSeries(search: string) {
    const { data } = await client.query({ query: SEARCH_SERIES_QUERY, variables: { search }, fetchPolicy: "no-cache" });

    return data?.search.series.data ?? [];
}

export async function searchStudios(search: string) {
    const { data } = await client.query({
        query: SEARCH_STUDIOS_QUERY,
        variables: { search },
        fetchPolicy: "no-cache",
    });

    return data?.search.studios.data ?? [];
}

export async function searchVideos(search: string) {
    const { data } = await client.query({ query: SEARCH_VIDEOS_QUERY, variables: { search }, fetchPolicy: "no-cache" });

    return data?.search.videos.data ?? [];
}
