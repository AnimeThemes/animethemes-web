import type { ArtistChoice } from "@/components/form/ArtistForm";
import { FormField, FormFields } from "@/components/form/FormFields";
import { Input } from "@/components/form/Input";
import { NumberInput } from "@/components/form/NumberInput";
import { Text } from "@/components/text/Text";

export interface ThemeStaffFields {
    key: string;
    id?: number;
    artist: ArtistChoice | null;
    role: string;
    alias: string | null;
    relevance?: number;
    dirty?: boolean;
    original?: {
        artistId?: number;
        role: string;
        alias: string | null;
        relevance?: number;
    };
}

export type ThemeStaffFormFields = Pick<ThemeStaffFields, "role" | "alias" | "relevance">;

export function ThemeStaffForm({
    value,
    setValue,
    withRelevance = false,
}: {
    value: ThemeStaffFormFields;
    setValue: (value: Partial<ThemeStaffFormFields>) => void;
    withRelevance?: boolean;
}) {
    return (
        <FormFields>
            <FormField>
                <Text>Role</Text>
                <Input value={value.role} onChange={(role) => setValue({ role })} inputProps={{ required: true }} />
            </FormField>
            <FormField>
                <Text>Alias</Text>
                <Input value={value.alias ?? ""} onChange={(alias) => setValue({ alias })} />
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
