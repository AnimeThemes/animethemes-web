import styled from "styled-components";

import { Datalist } from "@/components/form/Datalist";
import { Input } from "@/components/form/Input";
import { Text } from "@/components/text/Text";

const FormField = styled.div`
    display: grid;
    gap: 6px;
    min-width: 0;
`;

const languageOptions = [
    "Romaji",
    "Short Romaji",
];

export interface SynonymsFormFields {
    id: string;
    publishedId?: number;
    language: string;
    text: string;
}

interface SynonymsFormProps<T extends SynonymsFormFields> {
    value: T;
    setValue: (value: Partial<T>) => void;
}

export function SynonymsForm<T extends SynonymsFormFields>({ value, setValue }: SynonymsFormProps<T>) {
    return (
        <>
            <FormField>
                <Text>Language</Text>
                <Datalist
                    value={value.language}
                    onChange={(language) => setValue({ ...value, language })}
                    options={languageOptions}
                />
            </FormField>
            <FormField>
                <Text>Text</Text>
                <Input
                    value={value.text}
                    onChange={(text) => setValue({ ...value, text })}
                />
            </FormField>
        </>
    );
}
