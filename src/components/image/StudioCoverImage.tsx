import { useState } from "react";
import type { ComponentPropsWithoutRef } from "react";
import styled from "styled-components";

import { FullWidthImage } from "@/components/image/FullWidthImage";
import { MultiCoverImage } from "@/components/image/MultiCoverImage";
import { AspectRatio } from "@/components/utils/AspectRatio";
import { type FragmentType, getFragmentData, graphql } from "@/graphql/generated";
import extractImages from "@/utils/extractImages";

const StyledImage = styled(FullWidthImage)`
    object-fit: contain;
    background-size: contain;
`;

export const STUDIO_COVER_IMAGE_STUDIO = graphql(`
    fragment StudioCoverImageStudio on Studio {
        id
        imagesV2 {
            ...extractImagesImage
        }
        anime {
            nodes {
                id
                title {
                    romaji
                }
                imagesV2 {
                    ...extractImagesImage
                }
            }
        }
    }
`);

interface StudioCoverImageProps extends ComponentPropsWithoutRef<typeof FullWidthImage> {
    studio: FragmentType<typeof STUDIO_COVER_IMAGE_STUDIO>;
}

export function StudioCoverImage({ studio: studioFragment, ...props }: StudioCoverImageProps) {
    const studio = getFragmentData(STUDIO_COVER_IMAGE_STUDIO, studioFragment);

    const { largeCover } = extractImages(studio.imagesV2);

    const [imageNotFound, setImageNotFound] = useState(!largeCover);

    return (
        <AspectRatio $ratio={2 / 3}>
            {!imageNotFound ? (
                <StyledImage
                    key={largeCover}
                    src={largeCover}
                    style={{ background: `url(${largeCover})`, backgroundSize: "10000%" }}
                    onError={() => setImageNotFound(true)}
                    {...props}
                />
            ) : (
                <MultiCoverImage
                    items={studio.anime.nodes.map((anime) => ({
                        ...extractImages(anime.imagesV2),
                        name: anime.title.romaji,
                    }))}
                    {...props}
                />
            )}
        </AspectRatio>
    );
}
