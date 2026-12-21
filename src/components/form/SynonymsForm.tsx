import { Datalist } from "@/components/form/Datalist";
import { FormField } from "@/components/form/FormFields";
import { Input } from "@/components/form/Input";
import { Text } from "@/components/text/Text";

const LANGUAGE_OPTIONS = ["Romaji", "Short Romaji"];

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
                    options={LANGUAGE_OPTIONS}
                />
            </FormField>
            <FormField>
                <Text>Text</Text>
                <Input value={value.text} onChange={(text) => setValue({ ...value, text })} />
            </FormField>
        </>
    );
}
