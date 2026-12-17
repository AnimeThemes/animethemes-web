import type { Dispatch, SetStateAction } from "react";
import styled from "styled-components";

import { Input } from "@/components/form/Input";
import { Text } from "@/components/text/Text";
import { toSlug } from "@/utils/createSlug";

const FormField = styled.div`
    display: grid;
    gap: 6px;
    min-width: 0;
`;

export interface SeriesFormFields {
    title: {
        romaji: string;
    };
    slug: string;
}

interface SeriesFormProps<T extends SeriesFormFields> {
    value: T;
    setValue: Dispatch<SetStateAction<T>>;
    withResources?: boolean;
}

export function SeriesForm<T extends SeriesFormFields>({
    value,
    setValue,
}: SeriesFormProps<T>) {
    return (
        <>
            <FormField>
                <Text>Romaji Title</Text>
                <Input
                    value={value.title.romaji}
                    onChange={(romaji) =>
                        setValue((previous) => ({
                            ...previous,
                            title: {
                                ...previous.title,
                                romaji,
                            },
                            slug: toSlug(romaji),
                        }))
                    }
                />
            </FormField>
            <FormField>
                <Text>Slug</Text>
                <Input
                    value={value.slug}
                    onChange={(slug) => setValue((previous) => ({ ...previous, slug }))}
                />
            </FormField>
        </>
    );
}