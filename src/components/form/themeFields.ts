import type { ARTIST_SUMMARY_CARD_ARTIST } from "@/components/card/ArtistSummaryCard";
import type { SONG_SUMMARY_CARD_SONG } from "@/components/card/SongSummaryCard";
import type { ResourceFormFields } from "@/components/form/ResourceForm";
import type { FragmentType } from "@/graphql/generated";
import type { ThemeType } from "@/graphql/generated/graphql";

export interface ArtistChoice extends FragmentType<typeof ARTIST_SUMMARY_CARD_ARTIST> {
    localId?: string;
    id?: number;
    name: {
        main: string;
        native: string | null
    };
    slug: string;
    resources?: Array<ResourceFormFields>;
    original?: Pick<ArtistChoice, "name" | "slug">;
}

export interface GroupChoice {
    localId?: string;
    id?: number;
    name: string;
    slug: string;
}

export interface StaffFields {
    key: string;
    id?: number;
    artist: ArtistChoice | null;
    member: ArtistChoice | null;
    alias: string | null;
    as: string | null;
    role: string;
    relevance?: number;
    dirty?: boolean;
    original?: Pick<StaffFields, "artist" | "member" | "alias" | "as" | "role" | "relevance">;
}

export interface SongChoice extends FragmentType<typeof SONG_SUMMARY_CARD_SONG> {
    localId?: string;
    id?: number;
    title: {
        romaji: string | null;
        native: string | null
    };
    original?: Pick<SongChoice, "title">;
    staff: Array<StaffFields>;
    staffOrderChanged?: boolean;
}

export interface EntryFields {
    key: string;
    id?: number;
    version: number | null;
    episodes: string | null;
    notes: string;
    spoiler: boolean;
    nsfw: boolean;
}

export interface ThemeFields {
    key: string;
    id?: number;
    type: ThemeType | null;
    sequence: number | null;
    slug: string;
    group: GroupChoice | null;
    song: SongChoice | null;
    entries: Array<EntryFields>;
}

export function themeSlug({ type, sequence, group, slug }: ThemeFields) {
    const prefix = type === "IN" ? type : `${type}${sequence ?? 1}`;
    return slug?.trim() || (group ? `${prefix}-${group.slug.trim()}` : prefix);
}
