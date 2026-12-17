import type { Dispatch, SetStateAction } from "react";
import styled from "styled-components";

import { Input } from "@/components/form/Input";
import type { GroupChoice } from "@/components/form/themeFields";
import { Text } from "@/components/text/Text";
import { toSlug } from "@/utils/createSlug";

const FormField = styled.div`
    display: grid;
    gap: 6px;
    min-width: 0;
`;

interface GroupFormProps {
    value: GroupChoice;
    setValue: Dispatch<SetStateAction<GroupChoice>>;
    withResources?: boolean;
}

export function GroupForm({
    value,
    setValue,
}: GroupFormProps) {
    return (
        <>
            <FormField>
                <Text>Name</Text>
                <Input
                    value={value.name}
                    onChange={(name) => setValue({ ...value, name, slug: toSlug(name) })}
                    inputProps={{ "aria-label": "Name" }}
                />
            </FormField>
            <FormField>
                <Text>Slug</Text>
                <Input
                    value={value.slug}
                    onChange={(slug) => setValue({ ...value, slug })}
                    inputProps={{ "aria-label": "Slug" }}
                />
            </FormField>
        </>
    );
}