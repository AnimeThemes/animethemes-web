import type { EntryFields } from "@/components/form/EntryForm";
import { FormField, FormFields } from "@/components/form/FormFields";
import type { GroupChoice } from "@/components/form/GroupForm";
import { Input } from "@/components/form/Input";
import { NumberInput } from "@/components/form/NumberInput";
import type { SongChoice } from "@/components/form/SongForm";
import type { ThemeStaffFields } from "@/components/form/ThemeStaffForm";
import { Listbox, ListboxOption } from "@/components/listbox/Listbox";
import { Text } from "@/components/text/Text";
import type { ThemeType } from "@/graphql/generated/graphql";

export interface ThemeFields {
    key: string;
    id?: number;
    type: ThemeType | null;
    sequence: number | null;
    slug: string;
    group: GroupChoice | null;
    song: SongChoice | null;
    entries: Array<EntryFields>;
    staff?: Array<ThemeStaffFields>;
}

type ThemeDetails = Pick<ThemeFields, "type" | "sequence" | "slug">;

export function ThemeForm({
    value,
    setValue,
}: {
    value: ThemeDetails;
    setValue: (value: Partial<ThemeDetails>) => void;
}) {
    return (
        <FormFields>
            <FormField>
                <Text>Type</Text>
                <Listbox
                    required
                    nullable
                    resettable
                    defaultValue={null}
                    value={value.type}
                    onValueChange={(type) => setValue({ type: type as ThemeFields["type"] })}
                >
                    <ListboxOption value={null} hidden>
                        Select
                    </ListboxOption>
                    <ListboxOption value="OP">Opening</ListboxOption>
                    <ListboxOption value="ED">Ending</ListboxOption>
                    <ListboxOption value="IN">Insert Song</ListboxOption>
                </Listbox>
            </FormField>
            <FormField>
                <Text>Sequence</Text>
                <NumberInput
                    value={value.sequence}
                    onChange={(sequence) => setValue({ sequence })}
                    inputProps={{ step: 1 }}
                />
            </FormField>
            <FormField>
                <Text>Slug</Text>
                <Input
                    value={value.slug}
                    onChange={(slug) => setValue({ slug })}
                    inputProps={{
                        required: true,
                        disabled: true,
                    }}
                />
            </FormField>
        </FormFields>
    );
}
