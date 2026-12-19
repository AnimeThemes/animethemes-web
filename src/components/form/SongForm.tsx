import type { SONG_SUMMARY_CARD_SONG } from "@/components/card/SongSummaryCard";
import { FormField } from "@/components/form/FormFields";
import { Input } from "@/components/form/Input";
import type { StaffFields } from "@/components/form/SongStaffForm";
import { Text } from "@/components/text/Text";
import type { FragmentType } from "@/graphql/generated";

export interface SongChoice extends FragmentType<typeof SONG_SUMMARY_CARD_SONG> {
    localId?: string;
    id?: number;
    title: {
        romaji: string | null;
        native: string | null;
    };
    original?: Pick<SongChoice, "title">;
    staff: Array<StaffFields>;
    staffOrderChanged?: boolean;
}

export function SongForm({
    title,
    onChange,
}: {
    title: SongChoice["title"];
    onChange: (value: SongChoice["title"]) => void;
}) {
    return (
        <>
            <FormField>
                <Text>Romaji Title</Text>
                <Input
                    value={title.romaji ?? ""}
                    onChange={(romaji) => onChange({ ...title, romaji })}
                />
            </FormField>
            <FormField>
                <Text>Native Title</Text>
                <Input
                    value={title.native ?? ""}
                    onChange={(native) => onChange({ ...title, native })}
                />
            </FormField>
        </>
    );
}
