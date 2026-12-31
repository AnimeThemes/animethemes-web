import { useState } from "react";

import { faMagnifyingGlass } from "@fortawesome/free-solid-svg-icons";

import { AnimeSummaryCard } from "@/components/card/AnimeSummaryCard";
import { EntitySearchModal } from "@/components/dialog/EntitySearchModal";
import { Repeater } from "@/components/repeater/Repeater";
import { Text } from "@/components/text/Text";
import { searchAnime } from "@/lib/client/search";
import createLocalId from "@/utils/createLocalId";

export type AnimeLinkChoice = Awaited<ReturnType<typeof searchAnime>>[number];

export interface AnimeLink {
    key: string;
    linkId?: number;
    anime: AnimeLinkChoice;
}

interface AnimeLinksEditorProps {
    value: Array<AnimeLink>;
    onChange: (value: Array<AnimeLink>) => void;
    onRemoveLink: (linkId: number) => void;
}

export function AnimeLinksEditor({ value, onChange, onRemoveLink }: AnimeLinksEditorProps) {
    const [searching, setSearching] = useState(false);
    const isLinked = (anime: AnimeLinkChoice) => value.some((link) => link.anime.id === anime.id);

    return (
        <>
            <Repeater<AnimeLink>
                header={<Text>Anime</Text>}
                value={value}
                onChange={onChange}
                getKey={(link) => link.key}
                alignItems="center"
                onAdd={() => setSearching(true)}
                addLabel="Search Anime"
                addIcon={faMagnifyingGlass}
                addIconOnly
                removeLabel="Detach Anime"
                onRemove={(link) => {
                    if (link.linkId !== undefined) {
                        onRemoveLink(link.linkId);
                    }
                }}
                renderItem={(link) => <AnimeSummaryCard anime={link.anime} />}
            />
            {searching && (
                <EntitySearchModal
                    title="Search anime"
                    search={async (term) => (await searchAnime(term)).filter((anime) => !isLinked(anime))}
                    getKey={(anime) => anime.id}
                    getLabel={(anime) => anime.title.romaji}
                    renderResult={(anime) => <AnimeSummaryCard anime={anime} />}
                    onSelect={(anime) => {
                        if (!isLinked(anime)) {
                            onChange([...value, { key: createLocalId(), anime }]);
                        }
                        setSearching(false);
                    }}
                    onClose={() => setSearching(false)}
                />
            )}
        </>
    );
}

export function addedAnimeIds(links: Array<AnimeLink>) {
    return links.filter((link) => link.linkId === undefined).map((link) => link.anime.id);
}
