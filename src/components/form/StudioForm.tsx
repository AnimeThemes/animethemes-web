import type { Dispatch, SetStateAction } from "react";

import type { STUDIO_SUMMARY_CARD_STUDIO } from "@/components/card/StudioSummaryCard";
import { FormField } from "@/components/form/FormFields";
import { type CurrentImage, ImageUploadField, type ImageUploadFields } from "@/components/form/ImageUploadField";
import { Input } from "@/components/form/Input";
import { type ResourceFormFields, toResourceFormFields } from "@/components/form/ResourceForm";
import { ResourcesRepeater } from "@/components/repeater/ResourcesRepeater";
import { TabPanels } from "@/components/switcher/TabPanels";
import { Text } from "@/components/text/Text";
import { type FragmentType, getFragmentData, graphql } from "@/graphql/generated";
import { toSlug } from "@/utils/createSlug";

export const STUDIO_FORM_STUDIO_DETAILS = graphql(`
    fragment StudioFormStudioDetails on Studio {
        id
        resourcesV2 {
            ...ResourceFormResource
        }
        imagesV2 {
            id
            link
            facet
        }
    }
`);

export interface StudioFormFields extends FragmentType<typeof STUDIO_SUMMARY_CARD_STUDIO> {
    name: string;
    slug: string;
    resources?: Array<ResourceFormFields>;
    removedResourceIds?: Array<number>;
    images?: Array<ImageUploadFields>;
    currentImages?: Array<CurrentImage>;
    removedImageIds?: Array<number>;
}

const studioTabs = [
    { key: "general", label: "General" },
    { key: "images", label: "Images" },
    { key: "resources", label: "Resources" },
] as const;

export type StudioFormSection = (typeof studioTabs)[number]["key"];

interface StudioFormProps<T extends StudioFormFields> {
    value: T;
    setValue: Dispatch<SetStateAction<T>>;
    withResources?: boolean;
    withImages?: boolean;
    canDeletePublishedImages?: boolean;
    canDeletePublishedResources?: boolean;
    section?: StudioFormSection;
}

export function StudioForm<T extends StudioFormFields>({
    value,
    setValue,
    withResources = false,
    withImages = false,
    canDeletePublishedImages = false,
    canDeletePublishedResources = false,
    section,
}: StudioFormProps<T>) {
    const general = (
        <>
            <FormField>
                <Text>Name</Text>
                <Input
                    value={value.name}
                    onChange={(name) => setValue((previous) => ({ ...previous, name, slug: toSlug(name) }))}
                />
            </FormField>
            <FormField>
                <Text>Slug</Text>
                <Input value={value.slug} onChange={(slug) => setValue((previous) => ({ ...previous, slug }))} />
            </FormField>
        </>
    );

    const images = withImages ? (
        <ImageUploadField
            label="Image"
            size="large"
            current={value.currentImages}
            removedImageIds={value.removedImageIds}
            onRemoveCurrent={
                canDeletePublishedImages
                    ? (removedImageIds) => setValue((previous) => ({ ...previous, removedImageIds }))
                    : undefined
            }
            value={value.images ?? []}
            onChange={(images) => setValue((previous) => ({ ...previous, images }))}
        />
    ) : undefined;

    const resources =
        withResources && value.resources ? (
            <ResourcesRepeater
                value={value.resources}
                canRemovePublished={canDeletePublishedResources}
                onChange={(resources, removed) =>
                    setValue((previous) => ({
                        ...previous,
                        resources,
                        removedResourceIds: [...(previous.removedResourceIds ?? []), ...removed],
                    }))
                }
            />
        ) : undefined;

    const panels = { general, images, resources };

    if (section) {
        return <>{panels[section]}</>;
    }

    return <TabPanels tabs={studioTabs} panels={panels} vertical />;
}

export function toStudioDetails(
    fragment: FragmentType<typeof STUDIO_FORM_STUDIO_DETAILS>,
): Pick<StudioFormFields, "resources" | "currentImages"> {
    const studio = getFragmentData(STUDIO_FORM_STUDIO_DETAILS, fragment);

    return {
        resources: toResourceFormFields(studio.resourcesV2),
        currentImages: studio.imagesV2.filter((image) => image.facet === "LARGE_COVER"),
    };
}
