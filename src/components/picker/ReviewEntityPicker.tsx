import { useApolloClient } from "@apollo/client/react";

import { ArtistSummaryCard } from "@/components/card/ArtistSummaryCard";
import { getSongSummaryTitle, SongSummaryCard } from "@/components/card/SongSummaryCard";
import { StudioSummaryCard } from "@/components/card/StudioSummaryCard";
import { SummaryCard } from "@/components/card/SummaryCard";
import { EntityPicker } from "@/components/picker/EntityPicker";
import { graphql } from "@/graphql/generated";
import type { ReviewEntityChoice, ReviewField } from "@/utils/reviewTree";

const reviewEntitySearchQuery = graphql(`
    query ReviewEntitySearch(
        $search: String!
        $song: Boolean! = false
        $group: Boolean! = false
        $artist: Boolean! = false
        $series: Boolean! = false
        $studio: Boolean! = false
    ) {
        search(search: $search) {
            songs @include(if: $song) {
                data {
                    ...SongSummaryCardSong
                    id
                    title {
                        romaji
                        native
                    }
                }
            }
            groups @include(if: $group) {
                data {
                    id
                    name
                    slug
                }
            }
            artists @include(if: $artist) {
                data {
                    ...ArtistSummaryCardArtist
                    id
                    slug
                    name {
                        main
                    }
                }
            }
            series @include(if: $series) {
                data {
                    id
                    slug
                    title {
                        romaji
                    }
                }
            }
            studios @include(if: $studio) {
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

interface ReviewEntityPickerProps {
    field: ReviewField;
    value: ReviewEntityChoice | null;
    onChange: (value: ReviewEntityChoice | null) => void;
    readOnly?: boolean;
}

export function ReviewEntityPicker({ field, value, onChange, readOnly = false }: ReviewEntityPickerProps) {
    const client = useApolloClient();

    async function search(term: string): Promise<Array<ReviewEntityChoice>> {
        const { data } = await client.query({
            query: reviewEntitySearchQuery,
            variables: {
                search: term,
                song: field.relation === "song",
                group: field.relation === "group",
                artist: field.relation === "artist",
                series: field.relation === "series",
                studio: field.relation === "studio",
            },
            fetchPolicy: "no-cache",
        });
        const results = data?.search;

        switch (field.relation) {
            case "song":
                return (results?.songs?.data ?? []).map((song) => ({
                    id: song.id,
                    label: getSongSummaryTitle(song),
                    song,
                }));
            case "group":
                return (results?.groups?.data ?? []).map((group) => ({
                    id: group.id,
                    label: group.name,
                    slug: group.slug,
                }));
            case "artist":
                return (results?.artists?.data ?? []).map((artist) => ({
                    id: artist.id,
                    label: artist.name.main,
                    slug: artist.slug,
                    artist,
                }));
            case "series":
                return (results?.series?.data ?? []).map((series) => ({
                    id: series.id,
                    label: series.title.romaji,
                    slug: series.slug,
                }));
            case "studio":
                return (results?.studios?.data ?? []).map((studio) => ({
                    id: studio.id,
                    label: studio.name,
                    slug: studio.slug,
                    studio,
                }));
            default:
                return [];
        }
    }

    function renderCard(item: ReviewEntityChoice) {
        if (item.song) return <SongSummaryCard song={item.song} />;
        if (item.artist) return <ArtistSummaryCard artist={item.artist} />;
        if (item.studio) return <StudioSummaryCard studio={item.studio} />;
        return (
            <SummaryCard
                title={item.label}
                description={item.draft ? "Draft · Save first" : (item.slug ?? undefined)}
                to={field.relation === "series" && item.slug && !item.draft ? `/series/${item.slug}` : undefined}
            />
        );
    }

    return (
        <EntityPicker
            label={field.label}
            required={field.required}
            readOnly={readOnly}
            value={value}
            onChange={onChange}
            search={search}
            getKey={(item) => item.id}
            describe={(item) => item.label}
            renderCard={renderCard}
        />
    );
}
