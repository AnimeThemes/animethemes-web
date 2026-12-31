import type { Dispatch, ReactNode, SetStateAction } from "react";

import { Column } from "@/components/box/Flex";
import type { ARTIST_SUMMARY_CARD_ARTIST } from "@/components/card/ArtistSummaryCard";
import { ArtistMemberForm } from "@/components/form/ArtistMemberForm";
import { FormField } from "@/components/form/FormFields";
import { type CurrentImage, ImageUploadField, type ImageUploadFields } from "@/components/form/ImageUploadField";
import { Input } from "@/components/form/Input";
import { type ResourceFormFields, toResourceFormFields } from "@/components/form/ResourceForm";
import type { SynonymsFormFields } from "@/components/form/SynonymsForm";
import { TextArea } from "@/components/form/TextArea";
import { FormSection, FormSectionTitle } from "@/components/layout/EditorLayout";
import { Repeater } from "@/components/repeater/Repeater";
import { ResourcesRepeater } from "@/components/repeater/ResourcesRepeater";
import { SynonymsRepeater } from "@/components/repeater/SynonymsRepeater";
import { TabPanels } from "@/components/switcher/TabPanels";
import { Text } from "@/components/text/Text";
import { type FragmentType, getFragmentData, graphql } from "@/graphql/generated";
import createLocalId from "@/utils/createLocalId";
import { toSlug } from "@/utils/createSlug";

export const ARTIST_FORM_ARTIST = graphql(`
    fragment ArtistFormArtist on Artist {
        ...ArtistSummaryCardArtist
        id
        name {
            main
            native
        }
        slug
    }
`);

export const ARTIST_FORM_ARTIST_DETAILS = graphql(`
    fragment ArtistFormArtistDetails on Artist {
        id
        information
        synonyms {
            id
            text
            language
        }
        resourcesV2 {
            ...ResourceFormResource
        }
        imagesV2 {
            id
            link
            facet
        }
        members {
            edges {
                id
                alias
                as
                notes
                relevance
                node {
                    ...ArtistFormArtist
                }
            }
        }
    }
`);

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
    removedImageIds?: Array<number>;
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
}: ArtistFormProps) {
    const show = (name: ArtistFormFieldName) => !fields || fields.includes(name);

    const details = (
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

    const general = withSynonyms ? (
        <>
            <FormSection>
                <FormSectionTitle>General</FormSectionTitle>
                {details}
            </FormSection>
            <FormSection>
                <SynonymsRepeater
                    header={<FormSectionTitle>Synonyms</FormSectionTitle>}
                    value={value.synonyms ?? []}
                    canRemovePublished={canRemovePublished}
                    onChange={(synonyms, removed) =>
                        setValue((previous) => ({
                            ...previous,
                            synonyms,
                            removedSynonymIds: [...(previous.removedSynonymIds ?? []), ...removed],
                        }))
                    }
                />
            </FormSection>
        </>
    ) : (
        details
    );

    const images = withImages ? (
        <ImageUploadField
            label="Images"
            size="large"
            multiple
            current={value.id === undefined ? undefined : (value.currentImages ?? [])}
            removedImageIds={value.removedImageIds}
            onRemoveCurrent={
                canRemovePublished
                    ? (removedImageIds) => setValue((previous) => ({ ...previous, removedImageIds }))
                    : undefined
            }
            value={value.images ?? []}
            onChange={(images) => setValue((previous) => ({ ...previous, images }))}
        />
    ) : undefined;

    const resources = withResources ? (
        <ResourcesRepeater
            value={value.resources ?? []}
            canRemovePublished={canRemovePublished}
            onChange={(resources, removed) =>
                setValue((previous) => ({
                    ...previous,
                    resources,
                    removedResourceIds: [...(previous.removedResourceIds ?? []), ...removed],
                }))
            }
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
                key: createLocalId(),
                member: null,
                alias: null,
                as: null,
                notes: null,
            })}
            addLabel="Add Member"
            removeLabel="Remove Member"
            canRemove={(member) => canRemovePublished || member.id === undefined}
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

    const panels = { general, images, resources, members };

    if (section) {
        return <>{panels[section]}</>;
    }

    return <TabPanels tabs={artistTabs} panels={panels} vertical />;
}

export function toArtistChoice(fragment: FragmentType<typeof ARTIST_FORM_ARTIST>): ArtistChoice & { id: number } {
    return getFragmentData(ARTIST_FORM_ARTIST, fragment);
}

export function toArtistDetails(
    fragment: FragmentType<typeof ARTIST_FORM_ARTIST_DETAILS>,
): Pick<ArtistChoice, "information" | "synonyms" | "resources" | "currentImages" | "members"> {
    const artist = getFragmentData(ARTIST_FORM_ARTIST_DETAILS, fragment);

    return {
        information: artist.information ?? null,
        synonyms: artist.synonyms.map((synonym) => ({
            id: String(synonym.id),
            publishedId: synonym.id,
            text: synonym.text ?? "",
            language: synonym.language ?? "",
        })),
        resources: toResourceFormFields(artist.resourcesV2),
        currentImages: artist.imagesV2.filter((image) => image.facet === "LARGE_COVER"),
        members: [...artist.members.edges]
            .sort((a, b) => a.relevance - b.relevance)
            .map((edge) => {
                const member = toArtistChoice(edge.node);
                const original = {
                    memberId: member.id,
                    alias: edge.alias ?? null,
                    as: edge.as ?? null,
                    notes: edge.notes ?? null,
                    relevance: edge.relevance,
                };

                return { ...original, key: String(edge.id), id: edge.id, member, original };
            }),
    };
}
