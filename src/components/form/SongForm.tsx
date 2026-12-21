import type { SONG_SUMMARY_CARD_SONG } from "@/components/card/SongSummaryCard";
import { FormField } from "@/components/form/FormFields";
import { Input } from "@/components/form/Input";
import type { ResourceFormFields } from "@/components/form/ResourceForm";
import { ResourcesRepeater } from "@/components/form/ResourcesRepeater";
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
