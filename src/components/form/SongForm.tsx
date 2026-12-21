import type { SONG_SUMMARY_CARD_SONG } from "@/components/card/SongSummaryCard";
import { toArtistChoice } from "@/components/form/ArtistForm";
import { FormField } from "@/components/form/FormFields";
import { Input } from "@/components/form/Input";
import { type ResourceFormFields, toResourceFormFields } from "@/components/form/ResourceForm";
import type { StaffFields } from "@/components/form/SongStaffForm";
import { ResourcesRepeater } from "@/components/repeater/ResourcesRepeater";
import { Text } from "@/components/text/Text";
import { type FragmentType, getFragmentData, graphql } from "@/graphql/generated";

export const SONG_FORM_SONG = graphql(`
    fragment SongFormSong on Song {
        ...SongSummaryCardSong
        id
        title {
            romaji
            native
        }
        resourcesV2 {
            ...ResourceFormResource
        }
        staff {
            id
            relevance
            alias
            as
            memberAlias
            memberAs
            role
            artist {
                ...ArtistFormArtist
            }
            member {
                ...ArtistFormArtist
            }
        }
    }
`);

export interface SongChoice extends FragmentType<typeof SONG_SUMMARY_CARD_SONG> {
    localId?: string;
    id?: number;
    title: {
        romaji: string | null;
        native: string | null;
    };
    original?: Pick<SongChoice, "title">;
    resources?: Array<ResourceFormFields>;
    removedResourceIds?: Array<number>;
    staff: Array<StaffFields>;
    staffOrderChanged?: boolean;
}

export function SongForm({
    title,
    onChange,
    resources,
    onResourcesChange,
    canRemovePublishedResources = false,
}: {
    title: SongChoice["title"];
    onChange: (value: SongChoice["title"]) => void;
    resources?: Array<ResourceFormFields>;
    onResourcesChange?: (resources: Array<ResourceFormFields>, removedPublishedIds: Array<number>) => void;
    canRemovePublishedResources?: boolean;
}) {
    return (
        <>
            <FormField>
                <Text>Romaji Title</Text>
                <Input value={title.romaji ?? ""} onChange={(romaji) => onChange({ ...title, romaji })} />
            </FormField>
            <FormField>
                <Text>Native Title</Text>
                <Input value={title.native ?? ""} onChange={(native) => onChange({ ...title, native })} />
            </FormField>
            {resources && onResourcesChange && (
                <ResourcesRepeater
                    value={resources}
                    onChange={onResourcesChange}
                    canRemovePublished={canRemovePublishedResources}
                />
            )}
        </>
    );
}

export function toSongChoice(fragment: FragmentType<typeof SONG_FORM_SONG>): SongChoice & { id: number } {
    const song = getFragmentData(SONG_FORM_SONG, fragment);

    return {
        ...song,
        resources: toResourceFormFields(song.resourcesV2),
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

                return { ...original, key: String(staff.id), original };
            }),
    };
}
