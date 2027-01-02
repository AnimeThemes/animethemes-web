import type { ReactNode } from "react";

import { ArtistSummaryCard } from "@/components/card/ArtistSummaryCard";
import { getSongSummaryTitle, SongSummaryCard } from "@/components/card/SongSummaryCard";
import { StudioSummaryCard } from "@/components/card/StudioSummaryCard";
import { SummaryCard } from "@/components/card/SummaryCard";
import { toArtistChoice } from "@/components/form/ArtistForm";
import { toSongChoice } from "@/components/form/SongForm";
import { EntityPicker } from "@/components/picker/EntityPicker";
import { searchArtists, searchGroups, searchSeries, searchSongs, searchStudios } from "@/lib/client/search";
import type { ReviewEntityChoice, ReviewField } from "@/utils/submissionReview";

async function searchChoices(relation: ReviewField["relation"], term: string): Promise<Array<ReviewEntityChoice>> {
    switch (relation) {
        case "song":
            return (await searchSongs(term)).map(toSongChoice).map((song) => ({
                id: song.id,
                label: getSongSummaryTitle(song),
                song,
            }));
        case "group":
            return (await searchGroups(term)).map((group) => ({ id: group.id, label: group.name, slug: group.slug }));
        case "artist":
            return (await searchArtists(term)).map(toArtistChoice).map((artist) => ({
                id: artist.id,
                label: artist.name.main,
                slug: artist.slug,
                artist,
            }));
        case "series":
            return (await searchSeries(term)).map((series) => ({
                id: series.id,
                label: series.title.romaji,
                slug: series.slug,
            }));
        case "studio":
            return (await searchStudios(term)).map((studio) => ({
                id: studio.id,
                label: studio.name,
                slug: studio.slug,
                studio,
            }));
        default:
            return [];
    }
}

interface ReviewEntityPickerProps {
    field: ReviewField;
    value: ReviewEntityChoice | null;
    onChange: (value: ReviewEntityChoice | null) => void;
    readOnly?: boolean;
    wrapSelectedCard?: (card: ReactNode) => ReactNode;
}

export function ReviewEntityPicker({
    field,
    value,
    onChange,
    readOnly = false,
    wrapSelectedCard,
}: ReviewEntityPickerProps) {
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
            search={(term) => searchChoices(field.relation, term)}
            getKey={(item) => item.id}
            describe={(item) => item.label}
            renderCard={renderCard}
            wrapSelectedCard={wrapSelectedCard}
        />
    );
}
