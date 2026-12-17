import type { Dispatch, SetStateAction } from "react";
import styled from "styled-components";

import type { STUDIO_SUMMARY_CARD_STUDIO } from "@/components/card/StudioSummaryCard";
import { Input } from "@/components/form/Input";
import { ResourceForm, type ResourceFormFields } from "@/components/form/ResourceForm";
import { createRepeaterId } from "@/components/repeater/EntityRepeater";
import { Repeater } from "@/components/repeater/Repeater";
import { Text } from "@/components/text/Text";
import type { FragmentType } from "@/graphql/generated";
import { toSlug } from "@/utils/createSlug";

const FormField = styled.div`
    display: grid;
    gap: 6px;
    min-width: 0;
`;

const FormSectionTitle = styled(Text)`
    font-size: 16px;
    font-weight: 600;
`;

export interface StudioFormFields extends FragmentType<typeof STUDIO_SUMMARY_CARD_STUDIO> {
    name: string;
    slug: string;
    resources?: Array<ResourceFormFields>;
    removedResourceIds?: Array<number>;
}

interface StudioFormProps<T extends StudioFormFields> {
    value: T;
    setValue: Dispatch<SetStateAction<T>>;
    withResources?: boolean;
    canDeletePublishedResources?: boolean;
}

export function StudioForm<T extends StudioFormFields>({
    value,
    setValue,
    withResources = false,
    canDeletePublishedResources = false,
}: StudioFormProps<T>) {
    return (
        <>
            <FormField>
                <Text>Name</Text>
                <Input
                    value={value.name}
                    onChange={(name) =>
                        setValue((previous) => ({
                            ...previous,
                            name,
                            slug: toSlug(name),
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
            {withResources && value.resources && (
                <Repeater
                    canRemove={(resource) => canDeletePublishedResources || resource.publishedId === undefined}
                    onRemove={(resource) => {
                        const id = resource.publishedId;

                        if (id === undefined || !canDeletePublishedResources) {
                            return;
                        }
                        setValue((previous) => ({
                            ...previous,
                            removedResourceIds: [...(previous.removedResourceIds ?? []), id],
                        }));
                    }}
                    header={<FormSectionTitle>Resources</FormSectionTitle>}
                    value={value.resources}
                    onChange={(resources) =>
                        setValue((previous) => ({
                            ...previous,
                            resources,
                        }))
                    }
                    getKey={(item) => item.id}
                    createItem={() => ({
                        id: createRepeaterId(),
                        site: null,
                        link: "",
                        external_id: null,
                        as: "",
                    })}
                    addLabel="Add Resource"
                    removeLabel="Delete Resource"
                    renderItem={(item, update) => <ResourceForm value={item} setValue={update} />}
                />
            )}
        </>
    );
}
