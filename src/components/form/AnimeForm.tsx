import type { Dispatch, SetStateAction } from "react";
import styled from "styled-components";

import { Input } from "@/components/form/Input";
import { NumberInput } from "@/components/form/NumberInput";
import { TextArea } from "@/components/form/TextArea";
import { Listbox, ListboxOption } from "@/components/listbox/Listbox";
import { Text } from "@/components/text/Text";
import type { AnimeFormat, AnimeSeason } from "@/graphql/generated/graphql";
import { toSlug } from "@/utils/createSlug";

const FormGrid = styled.div<{ $columns?: number }>`
    display: grid;
    grid-template-columns: repeat(${({ $columns = 6 }) => $columns}, minmax(0, 1fr));
    gap: 24px;
    width: 100%;
`;

const FormField = styled.div<{ $span?: number }>`
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
    grid-column: span ${({ $span = 3 }) => $span};
`;

export interface AnimeFormFields {
    title: {
        romaji: string;
        english: string | null;
        native: string | null;
    };
    slug: string;
    season: AnimeSeason | null;
    year: number | null;
    format: AnimeFormat | null;
    synopsis: string | null;
}

interface AnimeFormProps<T extends AnimeFormFields> {
    value: T;
    setValue: Dispatch<SetStateAction<T>>;
}

export function AnimeForm<T extends AnimeFormFields>({ value, setValue }: AnimeFormProps<T>) {
    return (
        <>
            <FormGrid $columns={6}>
                <FormField>
                    <Text>Romaji Title</Text>
                    <Input
                        value={value.title.romaji}
                        onChange={(newTitle) => setValue({ ...value, title: { ...value.title, romaji: newTitle }, slug: toSlug(newTitle) })}
                        inputProps={{ "aria-label": "Romaji Title", required: true, pattern: ".*\\S.*" }}
                    />
                </FormField>
                <FormField>
                    <Text>Slug</Text>
                    <Input
                        value={value.slug ?? ""}
                        onChange={(newSlug) => setValue({ ...value, slug: newSlug })}
                        inputProps={{ "aria-label": "Anime Slug", required: true, pattern: ".*\\S.*" }}
                    />
                </FormField>
                <FormField>
                    <Text>English Title</Text>
                    <Input
                        value={value.title.english ?? ""}
                        onChange={(newTitle) => setValue({ ...value, title: { ...value.title, english: newTitle } })}
                    />
                </FormField>
                <FormField>
                    <Text>Native Title</Text>
                    <Input
                        value={value.title.native ?? ""}
                        onChange={(newTitle) => setValue({ ...value, title: { ...value.title, native: newTitle } })}
                    />
                </FormField>
                <FormField $span={2}>
                    <Text>Year</Text>
                    <NumberInput
                        value={value.year ?? null}
                        onChange={(newYear) => setValue({ ...value, year: newYear })}
                        inputProps={{ step: "any" }}
                    />
                </FormField>
                <FormField $span={2}>
                    <Text>Season</Text>
                    <Listbox
                        value={value.season ?? null}
                        defaultValue={null}
                        onValueChange={(newSeason) => setValue({ ...value, season: newSeason as AnimeSeason })}
                        nullable
                        resettable
                    >
                        <ListboxOption value={null} hidden>
                            Select
                        </ListboxOption>
                        <ListboxOption value="WINTER">Winter</ListboxOption>
                        <ListboxOption value="SPRING">Spring</ListboxOption>
                        <ListboxOption value="SUMMER">Summer</ListboxOption>
                        <ListboxOption value="FALL">Fall</ListboxOption>
                    </Listbox>
                </FormField>
                <FormField $span={2}>
                    <Text>Format</Text>
                    <Listbox
                        value={value.format ?? null}
                        defaultValue={null}
                        onValueChange={(newFormat) => setValue({ ...value, format: newFormat as AnimeFormat })}
                        nullable
                        resettable
                    >
                        <ListboxOption value={null} hidden> Select</ListboxOption>
                        <ListboxOption value="TV">TV</ListboxOption>
                        <ListboxOption value="TV_SHORT">TV Short</ListboxOption>
                        <ListboxOption value="OVA">OVA</ListboxOption>
                        <ListboxOption value="MOVIE">Movie</ListboxOption>
                        <ListboxOption value="SPECIAL">Special</ListboxOption>
                        <ListboxOption value="ONA">ONA</ListboxOption>
                    </Listbox>
                </FormField>
                <FormField $span={6}>
                    <Text>Synopsis</Text>
                    <TextArea
                        value={value.synopsis ?? ""}
                        onChange={(e) => setValue({ ...value, synopsis: e.target.value })}
                        rows={5}
                    />
                </FormField>
            </FormGrid>
        </>
    );
}
