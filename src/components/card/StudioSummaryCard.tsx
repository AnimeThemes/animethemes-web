import { type SyntheticEvent, useState } from "react";

import type { Property } from "csstype";

import { SummaryCard } from "@/components/card/SummaryCard";
import { type FragmentType, getFragmentData, graphql } from "@/graphql/generated";
import extractBackgroundColor from "@/utils/extractBackgroundColor";
import extractImages from "@/utils/extractImages";

export const STUDIO_SUMMARY_CARD_STUDIO = graphql(`
    fragment StudioSummaryCardStudio on Studio {
        id
        slug
        name
        images {
            nodes {
                ...extractImagesImage
            }
        }
    }
`);

interface StudioSummaryCardProps {
    studio: FragmentType<typeof STUDIO_SUMMARY_CARD_STUDIO>;
    linkToStudio?: boolean;
}

export function StudioSummaryCard({ studio: studioFragment, linkToStudio = true }: StudioSummaryCardProps) {
    const studio = getFragmentData(STUDIO_SUMMARY_CARD_STUDIO, studioFragment);

    const [backgroundColor, setBackgroundColor] = useState<Property.Background>();

    function handleLoad(event: SyntheticEvent<HTMLImageElement>) {
        const image = event.currentTarget;
        const color = extractBackgroundColor(image);

        if (color) {
            setBackgroundColor(color);
        }
    }

    return (
        <SummaryCard
            key={studio.slug}
            title={studio.name}
            description="Studio"
            to={linkToStudio ? `/studio/${studio.slug}` : undefined}
            image={extractImages(studio.images?.nodes ?? []).largeCover}
            imageProps={{
                $objectFit: "contain",
                $backgroundColor: backgroundColor,
                onLoad: handleLoad,
            }}
        />
    );
}
