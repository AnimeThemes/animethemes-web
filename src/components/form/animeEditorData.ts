import type { AnimeTarget } from "@/components/form/animeUpserts";
import type { ArtistChoice } from "@/components/form/ArtistForm";
import type { ResourceFormFields } from "@/components/form/ResourceForm";
import type { SongChoice } from "@/components/form/SongForm";
import { type FragmentType, getFragmentData, graphql } from "@/graphql/generated";
import type { AnimePublicationTargetQuery, ResourceFormResourceFragment } from "@/graphql/generated/graphql";

export const resourceFormResource = graphql(`
    fragment ResourceFormResource on ExternalResource {
        id
        site
        link
        externalId
        as
    }
`);

const artistEditorArtist = graphql(`
    fragment ArtistEditorArtist on Artist {
        ...ArtistSummaryCardArtist
        id
        name {
            main
            native
        }
        slug
    }
`);

export function toResourceFields(resource: ResourceFormResourceFragment): ResourceFormFields {
    const fields = {
        as: resource.as,
        link: resource.link,
        site: resource.site,
        external_id: resource.externalId,
    };
    return {
        ...fields,
        id: String(resource.id),
        publishedId: resource.id,
        original: fields,
    };
}

export function toArtistChoice(fragment: FragmentType<typeof artistEditorArtist>): ArtistChoice & { id: number } {
    return getFragmentData(artistEditorArtist, fragment);
}

type AnimeResult = NonNullable<AnimePublicationTargetQuery["anime"]>;
type SongResult = NonNullable<AnimeResult["themes"][number]["song"]>;

export function toSongChoice(song: SongResult): SongChoice {
    return {
        ...song,
        resources: getFragmentData(resourceFormResource, song.resourcesV2).map(toResourceFields),
        staff: [...song.staff]
            .sort((a, b) => a.relevance - b.relevance)
            .map((staff) => {
                const original = {
                    ...staff,
                    artist: toArtistChoice(staff.artist),
                    member: staff.member && toArtistChoice(staff.member),
                    alias: staff.alias ?? "",
                    as: staff.as ?? "",
                    memberAlias: staff.memberAlias ?? null,
                    memberAs: staff.memberAs ?? null,
                };

                return {
                    ...original,
                    key: String(staff.id),
                    original,
                };
            }),
    };
}

export function toAnimeTarget(anime: AnimeResult): AnimeTarget {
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
                    resources: getFragmentData(resourceFormResource, entry.resources).map(toResourceFields),
                })),
            })),
            synonyms: anime.synonyms.map((synonym) => ({
                id: String(synonym.id),
                publishedId: synonym.id,
                text: synonym.text,
                language: synonym.language ?? "",
            })),
            resources: getFragmentData(resourceFormResource, anime.resourcesV2).map(toResourceFields),
            series: anime.series.edges.map(({ id, node }) => ({
                id: String(id),
                linkId: id,
                entity: node,
            })),
            studios: anime.studios.edges.map(({ id, node }) => ({
                id: String(id),
                linkId: id,
                entity: node,
            })),
        },
    };
}
