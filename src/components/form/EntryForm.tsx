import { Column } from "@/components/box/Flex";
import { FormField, FormFields } from "@/components/form/FormFields";
import { Input } from "@/components/form/Input";
import { NumberInput } from "@/components/form/NumberInput";
import Switch from "@/components/form/Switch";
import { TextArea } from "@/components/form/TextArea";
import { Text } from "@/components/text/Text";

export interface EntryFields {
    key: string;
    id?: number;
    version: number | null;
    episodes: string | null;
    notes: string;
    spoiler: boolean;
    nsfw: boolean;
}

type EntryDetails = Pick<EntryFields, "key" | "version" | "episodes" | "notes" | "spoiler" | "nsfw">;

export function EntryForm({
    value,
    setValue,
}: {
    value: EntryDetails;
    setValue: (value: Partial<EntryDetails>) => void;
}) {
    return (
        <Column style={{ "--gap": "16px" }}>
            <FormFields>
                <FormField>
                    <Text>Version</Text>
                    <NumberInput
                        value={value.version}
                        onChange={(version) => setValue({ version })}
                        inputProps={{ step: 1, required: true }}
                    />
                </FormField>
                <FormField>
                    <Text>Episodes</Text>
                    <Input
                        value={value.episodes ?? ""}
                        onChange={(episodes) => setValue({ episodes })}
                    />
                </FormField>
                <FormField>
                    <Text>Spoiler</Text>
                    <Switch
                        id={`entry-${value.key}-spoiler`}
                        isChecked={value.spoiler}
                        onCheckedChange={(spoiler) => setValue({ spoiler })}
                    />
                </FormField>
                <FormField>
                    <Text>NSFW</Text>
                    <Switch
                        id={`entry-${value.key}-nsfw`}
                        isChecked={value.nsfw}
                        onCheckedChange={(nsfw) => setValue({ nsfw })}
                    />
                </FormField>
            </FormFields>
            <FormField>
                <Text>Notes</Text>
                <TextArea
                    value={value.notes}
                    onChange={(event) => setValue({ notes: event.target.value })}
                />
            </FormField>
        </Column>
    );
}
