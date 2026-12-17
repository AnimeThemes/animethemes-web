import { type SyntheticEvent, useState } from "react";

import type { Property } from "csstype";

import { SummaryCard } from "@/components/card/SummaryCard";
import { type FragmentType, getFragmentData, graphql } from "@/graphql/generated";
import extractBackgroundColor from "@/utils/extractBackgroundColor";
import extractImages from "@/utils/extractImages";

export const SONG_SUMMARY_CARD_SONG = graphql(`
    fragment SongSummaryCardSong on Song {
        id
        title {
            romaji
            native
        }
        themes {
            id
            anime {
                id
                imagesV2 {
                    ...extractImagesImage
                }
            }
        }
    }
`);

interface SongSummaryCardProps {
    song: FragmentType<typeof SONG_SUMMARY_CARD_SONG>;
}

export function getSongSummaryTitle(song: { id?: number; title: { romaji: string | null; native: string | null } }) {
    return song.title.romaji || song.title.native || (song.id === undefined ? "Untitled song" : `Song #${song.id}`);
}

export function SongSummaryCard({ song: songFragment }: SongSummaryCardProps) {
    const song = getFragmentData(SONG_SUMMARY_CARD_SONG, songFragment);

    const [backgroundColor, setBackgroundColor] = useState<Property.Background>();

    const title = getSongSummaryTitle(song);
    const cover = song.themes
        ?.map(({ anime }) => {
            const { smallCover, largeCover } = extractImages(anime.imagesV2);

            return smallCover ?? largeCover;
        })
        .find(Boolean);

    function handleLoad(event: SyntheticEvent<HTMLImageElement>) {
        const image = event.currentTarget;
        const color = extractBackgroundColor(image);

        if (color) {
            setBackgroundColor(color);
        }
    }

    return (
        <SummaryCard
            key={song.id}
            title={title}
            description={song.title.native !== title ? song.title.native : undefined}
            image={cover}
            imageProps={{
                $objectFit: "contain",
                $backgroundColor: backgroundColor,
                onLoad: handleLoad,
            }}
        />
    );
}
