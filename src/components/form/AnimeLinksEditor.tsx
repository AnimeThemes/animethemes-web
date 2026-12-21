import { useState } from "react";

import { useApolloClient } from "@apollo/client/react";
import { faMagnifyingGlass } from "@fortawesome/free-solid-svg-icons";

import { AnimeSummaryCard } from "@/components/card/AnimeSummaryCard";
import { EntitySearchModal } from "@/components/modal/EntitySearchModal";
import { createRepeaterId } from "@/components/repeater/EntityRepeater";
import { Repeater } from "@/components/repeater/Repeater";
import { Text } from "@/components/text/Text";
import { graphql } from "@/graphql/generated";
import type { AnimeLinkSearchQuery } from "@/graphql/generated/graphql";

const animeLinkSearchQuery = graphql(`
    query AnimeLinkSearch($search: String!) {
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

export type AnimeLinkChoice = AnimeLinkSearchQuery["search"]["anime"]["data"][number];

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
    const client = useApolloClient();
    const [searching, setSearching] = useState(false);

    async function searchAnime(search: string) {
        const { data } = await client.query({
            query: animeLinkSearchQuery,
            variables: { search },
            fetchPolicy: "no-cache",
        });

        return data?.search.anime.data ?? [];
    }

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
                    search={searchAnime}
                    getKey={(anime) => anime.id}
                    getLabel={(anime) => anime.title.romaji}
                    renderResult={(anime) => <AnimeSummaryCard anime={anime} />}
                    onSelect={(anime) => {
                        if (!value.some((link) => link.anime.id === anime.id)) {
                            onChange([...value, { key: createRepeaterId(), anime }]);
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
