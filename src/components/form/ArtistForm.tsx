import type { Dispatch, SetStateAction } from "react";
import styled from "styled-components";

import { Input } from "@/components/form/Input";
import { ResourceForm } from "@/components/form/ResourceForm";
import type { ArtistChoice } from "@/components/form/themeFields";
import { createRepeaterId } from "@/components/repeater/EntityRepeater";
import { Repeater } from "@/components/repeater/Repeater";
import { Text } from "@/components/text/Text";
import { toSlug } from "@/utils/createSlug";

const FormField = styled.div`
    display: grid;
    gap: 6px;
    min-width: 0;
`;

interface ArtistFormProps {
    value: ArtistChoice;
    setValue: Dispatch<SetStateAction<ArtistChoice>>;
}

export function ArtistForm({ value, setValue }: ArtistFormProps) {
    return (
        <>
            <FormField>
                <Text>Name</Text>
                <Input
                    value={value.name.main}
                    onChange={(main) =>
                        setValue((previous) => ({
                            ...previous,
                            name: { ...previous.name, main },
                            slug:
                                previous.id === undefined && previous.slug === toSlug(previous.name.main)
                                    ? toSlug(main)
                                    : previous.slug,
                        }))
                    }
                    inputProps={{ "aria-label": "Name" }}
                />
            </FormField>
            <FormField>
                <Text>Native Name</Text>
                <Input
                    value={value.name.native ?? ""}
                    onChange={(native) => setValue((previous) => ({ ...previous, name: { ...previous.name, native } }))}
                    inputProps={{ "aria-label": "Native Name" }}
                />
            </FormField>
            <FormField>
                <Text>Slug</Text>
                <Input
                    value={value.slug}
                    onChange={(slug) => setValue((previous) => ({ ...previous, slug }))}
                    inputProps={{ "aria-label": "Slug" }}
                />
            </FormField>
            <Repeater
                header={<Text>Resources</Text>}
                value={value.resources ?? []}
                onChange={(resources) => setValue((previous) => ({ ...previous, resources }))}
                getKey={(resource) => resource.id}
                createItem={() => ({
                    id: createRepeaterId(),
                    site: null,
                    link: null,
                    external_id: null,
                    as: null,
                })}
                addLabel="Add Resource"
                removeLabel="Delete Resource"
                canRemove={(resource) => resource.publishedId === undefined}
                renderItem={(resource, setResource) => <ResourceForm value={resource} setValue={setResource} />}
            />
        </>
    );
}
