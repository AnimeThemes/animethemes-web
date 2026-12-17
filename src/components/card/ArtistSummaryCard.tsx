import { SummaryCard } from "@/components/card/SummaryCard";
import { type FragmentType, getFragmentData, graphql } from "@/graphql/generated";
import extractImages from "@/utils/extractImages";

export const ARTIST_SUMMARY_CARD_ARTIST = graphql(`
    fragment ArtistSummaryCardArtist on Artist {
        id
        slug
        name {
            main
        }
        imagesV2 {
            ...extractImagesImage
        }
    }
`);

type ArtistSummaryCardProps = {
    artist: FragmentType<typeof ARTIST_SUMMARY_CARD_ARTIST>;
    as?: string | null;
    roles?: Array<string>;
    linkToArtist?: boolean;
};

export function ArtistSummaryCard({ artist: artistFragment, as, roles, linkToArtist = true }: ArtistSummaryCardProps) {
    const artist = getFragmentData(ARTIST_SUMMARY_CARD_ARTIST, artistFragment);

    const { smallCover } = extractImages(artist.imagesV2 ?? []);

    const description = (
        <SummaryCard.Description>
            <span>
                {!roles?.length
                    ? "Artist"
                    : roles.length > 1
                        ? `${roles.slice(0, -1).join(", ")} & ${roles.at(-1)}`
                        : roles[0]
                }
            </span>
            {!!as && <span>As {as}</span>}
        </SummaryCard.Description>
    );

    return (
        <SummaryCard
            title={artist.name.main}
            description={description}
            image={smallCover}
            to={linkToArtist ? `/artist/${artist.slug}` : undefined}
        />
    );
}
