import type { ArtistChoice } from "@/components/form/ArtistForm";
import { Datalist } from "@/components/form/Datalist";
import { FormField, FormFields } from "@/components/form/FormFields";
import { Input } from "@/components/form/Input";
import { NumberInput } from "@/components/form/NumberInput";
import { Text } from "@/components/text/Text";

export interface StaffFields {
    key: string;
    id?: number;
    artist: ArtistChoice | null;
    member: ArtistChoice | null;
    alias: string | null;
    as: string | null;
    memberAlias?: string | null;
    memberAs?: string | null;
    role: string;
    relevance?: number;
    dirty?: boolean;
    original?: Pick<
        StaffFields,
        "artist" | "member" | "alias" | "as" | "memberAlias" | "memberAs" | "role" | "relevance"
    >;
}

const songStaffRoles = [
    "A&R",
    "Arrangement",
    "Assistance",
    "Choreography",
    "Composition",
    "Featuring",
    "Lyrics",
    "Mixing",
    "Performance",
    "Piano",
    "Producer",
    "Production",
    "Production Assistance",
    "Production Manager",
    "Recording",
    "Strings Arrangement",
];

export type SongStaffFormFields = Pick<StaffFields, "role" | "alias" | "as" | "memberAlias" | "memberAs" | "relevance">;

export function SongStaffForm({
    value,
    setValue,
    withMemberFields = false,
    withRelevance = false,
}: {
    value: SongStaffFormFields;
    setValue: (value: Partial<SongStaffFormFields>) => void;
    withMemberFields?: boolean;
    withRelevance?: boolean;
}) {
    return (
        <FormFields>
            <FormField>
                <Text>Role</Text>
                <Datalist value={value.role} onChange={(role) => setValue({ role })} options={songStaffRoles} />
            </FormField>
            <FormField>
                <Text>Alias</Text>
                <Input value={value.alias ?? ""} onChange={(alias) => setValue({ alias })} />
            </FormField>
            <FormField>
                <Text>As</Text>
                <Input value={value.as ?? ""} onChange={(as) => setValue({ as })} />
            </FormField>
            {withMemberFields && (
                <>
                    <FormField>
                        <Text>Member alias</Text>
                        <Input value={value.memberAlias ?? ""} onChange={(memberAlias) => setValue({ memberAlias })} />
                    </FormField>
                    <FormField>
                        <Text>Member as</Text>
                        <Input value={value.memberAs ?? ""} onChange={(memberAs) => setValue({ memberAs })} />
                    </FormField>
                </>
            )}
            {withRelevance && (
                <FormField>
                    <Text>Relevance</Text>
                    <NumberInput
                        value={value.relevance ?? null}
                        onChange={(relevance) => setValue({ relevance: relevance ?? undefined })}
                    />
                </FormField>
            )}
        </FormFields>
    );
}
