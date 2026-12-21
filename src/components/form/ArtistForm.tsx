import type { Dispatch, ReactNode, SetStateAction } from "react";
import styled from "styled-components";

import { Column } from "@/components/box/Flex";
import type { ARTIST_SUMMARY_CARD_ARTIST } from "@/components/card/ArtistSummaryCard";
import { ArtistMemberForm } from "@/components/form/ArtistMemberForm";
import { type CurrentImage, ImageUploadField, type ImageUploadFields } from "@/components/form/ImageUploadField";
import { Input } from "@/components/form/Input";
import { ResourceForm, type ResourceFormFields } from "@/components/form/ResourceForm";
import { SynonymsForm, type SynonymsFormFields } from "@/components/form/SynonymsForm";
import { TextArea } from "@/components/form/TextArea";
import { createRepeaterId } from "@/components/repeater/EntityRepeater";
import { Repeater } from "@/components/repeater/Repeater";
import { VerticalTabPanels } from "@/components/switcher/VerticalTabPanels";
import { Text } from "@/components/text/Text";
import type { FragmentType } from "@/graphql/generated";
import { toSlug } from "@/utils/createSlug";

const FormField = styled.div`
    display: grid;
    gap: 6px;
    min-width: 0;
`;

export interface ArtistMemberFields {
    key: string;
    id?: number;
    member: ArtistChoice | null;
    alias: string | null;
    as: string | null;
    notes: string | null;
    relevance?: number;
    dirty?: boolean;
    original?: {
        memberId?: number;
        alias: string | null;
        as: string | null;
        notes: string | null;
        relevance?: number;
    };
}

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
    removedResourceIds?: Array<number>;
    synonyms?: Array<SynonymsFormFields>;
    removedSynonymIds?: Array<number>;
    images?: Array<ImageUploadFields>;
    currentImages?: Array<CurrentImage>;
    members?: Array<ArtistMemberFields>;
    removedMemberIds?: Array<number>;
    original?: Pick<ArtistChoice, "name" | "slug" | "information">;
}

const artistTabs = [
    { key: "general", label: "General" },
    { key: "images", label: "Images" },
    { key: "resources", label: "Resources" },
    { key: "members", label: "Members" },
] as const;

export type ArtistFormFieldName = "name.main" | "name.native" | "slug" | "information";

export type ArtistFormSection = (typeof artistTabs)[number]["key"];

interface ArtistFormProps {
    value: ArtistChoice;
    setValue: Dispatch<SetStateAction<ArtistChoice>>;
    withResources?: boolean;
    withImages?: boolean;
    withSynonyms?: boolean;
    fields?: ReadonlyArray<string>;
    section?: ArtistFormSection;
    canRemovePublished?: boolean;
    renderMemberPicker?: (member: ArtistChoice | null, select: (member: ArtistChoice | null) => void) => ReactNode;
    canRemovePublishedMembers?: boolean;
}

export function ArtistForm({
    value,
    setValue,
    withResources = true,
    withImages = true,
    withSynonyms = false,
    fields,
    section,
    canRemovePublished = false,
    renderMemberPicker,
    canRemovePublishedMembers = false,
}: ArtistFormProps) {
    const show = (name: ArtistFormFieldName) => !fields || fields.includes(name);

    const general = (
        <>
            {show("name.main") && (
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
            )}
            {show("name.native") && (
                <FormField>
                    <Text>Native Name</Text>
                    <Input
                        value={value.name.native ?? ""}
                        onChange={(native) =>
                            setValue((previous) => ({ ...previous, name: { ...previous.name, native } }))
                        }
                    />
                </FormField>
            )}
            {show("slug") && (
                <FormField>
                    <Text>Slug</Text>
                    <Input value={value.slug} onChange={(slug) => setValue((previous) => ({ ...previous, slug }))} />
                </FormField>
            )}
            {show("information") && (
                <FormField>
                    <Text>Information</Text>
                    <TextArea
                        value={value.information ?? ""}
                        onChange={(event) => setValue((previous) => ({ ...previous, information: event.target.value }))}
                    />
                </FormField>
            )}
        </>
    );

    const synonyms = withSynonyms ? (
        <Repeater<SynonymsFormFields>
            header={<Text>Synonyms</Text>}
            value={value.synonyms ?? []}
            onChange={(synonyms) => setValue((previous) => ({ ...previous, synonyms }))}
            getKey={(synonym) => synonym.id}
            createItem={() => ({ id: createRepeaterId(), language: "", text: "" })}
            addLabel="Add Synonym"
            removeLabel="Delete Synonym"
            canRemove={(synonym) => canRemovePublished || synonym.publishedId === undefined}
            onRemove={(synonym) => {
                const id = synonym.publishedId;

                if (id === undefined || !canRemovePublished) {
                    return;
                }

                setValue((previous) => ({
                    ...previous,
                    removedSynonymIds: [...(previous.removedSynonymIds ?? []), id],
                }));
            }}
            renderItem={(synonym, update) => <SynonymsForm value={synonym} setValue={update} />}
        />
    ) : undefined;

    const images = withImages ? (
        <ImageUploadField
            label="Images"
            multiple
            current={value.id === undefined ? undefined : (value.currentImages ?? [])}
            value={value.images ?? []}
            onChange={(images) => setValue((previous) => ({ ...previous, images }))}
        />
    ) : undefined;

    const resources = withResources ? (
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
            canRemove={(resource) => canRemovePublished || resource.publishedId === undefined}
            onRemove={(resource) => {
                const id = resource.publishedId;

                if (id === undefined || !canRemovePublished) {
                    return;
                }

                setValue((previous) => ({
                    ...previous,
                    removedResourceIds: [...(previous.removedResourceIds ?? []), id],
                }));
            }}
            renderItem={(resource, setResource) => <ResourceForm value={resource} setValue={setResource} />}
        />
    ) : undefined;

    const members = renderMemberPicker ? (
        <Repeater<ArtistMemberFields>
            header={<Text>Members</Text>}
            value={value.members ?? []}
            onChange={(members) => setValue((previous) => ({ ...previous, members }))}
            reorderable
            getKey={(member) => member.key}
            createItem={() => ({
                key: createRepeaterId(),
                member: null,
                alias: null,
                as: null,
                notes: null,
            })}
            addLabel="Add Member"
            removeLabel="Remove Member"
            canRemove={(member) => canRemovePublishedMembers || member.id === undefined}
            onRemove={(member) => {
                const id = member.id;

                if (id === undefined) {
                    return;
                }

                setValue((previous) => ({
                    ...previous,
                    removedMemberIds: [...(previous.removedMemberIds ?? []), id],
                }));
            }}
            renderItem={(member, update) => (
                <Column style={{ "--gap": "12px" }}>
                    {renderMemberPicker(member.member, (selected) => update({ member: selected, dirty: true }))}
                    <ArtistMemberForm value={member} setValue={(changes) => update({ ...changes, dirty: true })} />
                </Column>
            )}
        />
    ) : undefined;

    const panels = {
        general: (
            <>
                {general}
                {synonyms}
            </>
        ),
        images,
        resources,
        members,
    };

    if (section) {
        return <>{panels[section]}</>;
    }

    return <VerticalTabPanels tabs={artistTabs} panels={panels} />;
}
