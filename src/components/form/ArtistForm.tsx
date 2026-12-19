import type { Dispatch, SetStateAction } from "react";
import styled from "styled-components";

import type { ARTIST_SUMMARY_CARD_ARTIST } from "@/components/card/ArtistSummaryCard";
import { Input } from "@/components/form/Input";
import { ResourceForm, type ResourceFormFields } from "@/components/form/ResourceForm";
import { TextArea } from "@/components/form/TextArea";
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

export interface ArtistChoice extends FragmentType<typeof ARTIST_SUMMARY_CARD_ARTIST> {
    localId?: string;
    id?: number;
    name: {
        main: string;
        native: string | null;
    };
    slug: string;
    information?: string | null;
    resources?: Array<ResourceFormFields>;
    original?: Pick<ArtistChoice, "name" | "slug">;
}

interface ArtistFormProps {
    value: ArtistChoice;
    setValue: Dispatch<SetStateAction<ArtistChoice>>;
    withResources?: boolean;
}

export function ArtistForm({ value, setValue, withResources = true }: ArtistFormProps) {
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
                />
            </FormField>
            <FormField>
                <Text>Native Name</Text>
                <Input
                    value={value.name.native ?? ""}
                    onChange={(native) => setValue((previous) => ({ ...previous, name: { ...previous.name, native } }))}
                />
            </FormField>
            <FormField>
                <Text>Slug</Text>
                <Input
                    value={value.slug}
                    onChange={(slug) => setValue((previous) => ({ ...previous, slug }))}
                />
            </FormField>
            <FormField>
                <Text>Information</Text>
                <TextArea
                    value={value.information ?? ""}
                    onChange={(event) => setValue((previous) => ({ ...previous, information: event.target.value }))}
                />
            </FormField>
            {withResources && (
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
            )}
        </>
    );
}
