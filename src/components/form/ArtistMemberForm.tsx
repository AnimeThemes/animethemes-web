import { FormField, FormFields } from "@/components/form/FormFields";
import { Input } from "@/components/form/Input";
import { NumberInput } from "@/components/form/NumberInput";
import { Text } from "@/components/text/Text";

export interface ArtistMemberFormFields {
    alias: string | null;
    as: string | null;
    notes: string | null;
    relevance?: number;
}

export function ArtistMemberForm({
    value,
    setValue,
    withRelevance = false,
}: {
    value: ArtistMemberFormFields;
    setValue: (value: Partial<ArtistMemberFormFields>) => void;
    withRelevance?: boolean;
}) {
    return (
        <FormFields>
            <FormField>
                <Text>Alias</Text>
                <Input value={value.alias ?? ""} onChange={(alias) => setValue({ alias })} />
            </FormField>
            <FormField>
                <Text>As</Text>
                <Input value={value.as ?? ""} onChange={(as) => setValue({ as })} />
            </FormField>
            <FormField>
                <Text>Notes</Text>
                <Input value={value.notes ?? ""} onChange={(notes) => setValue({ notes })} />
            </FormField>
            {withRelevance && (
                <FormField>
                    <Text>Relevance</Text>
                    <NumberInput
                        value={value.relevance ?? null}
                        onChange={(relevance) => setValue({ relevance: relevance ?? undefined })}
                        inputProps={{ min: 1, step: 1 }}
                    />
                </FormField>
            )}
        </FormFields>
    );
}
