import { useRouter } from "next/router";

import { skipToken, useQuery } from "@apollo/client/react";

import { ModeratorGate } from "@/components/auth/ModeratorGate";
import { SeriesEditor } from "@/components/editor/SeriesEditor";
import { SEO } from "@/components/seo/SEO";
import { Text } from "@/components/text/Text";
import { graphql } from "@/graphql/generated";
import useAuth from "@/hooks/useAuth";

const SERIES_EDIT_PAGE_QUERY = graphql(`
    query SeriesEditPage($slug: String!) {
        series(slug: $slug) {
            id
            slug
            title {
                romaji
            }
            anime {
                edges {
                    id
                    node {
                        ...AnimeSummaryCardAnime
                        id
                        slug
                        title {
                            romaji
                        }
                    }
                }
            }
        }
    }
`);

export function getServerSideProps() {
    return { props: { contentMaxWidth: 1440 } };
}

export default function SeriesEditPage() {
    const router = useRouter();
    const { permissions } = useAuth();
    const slug = typeof router.query.seriesSlug === "string" ? router.query.seriesSlug : undefined;
    const { data, loading, error } = useQuery(
        SERIES_EDIT_PAGE_QUERY,
        permissions?.isModerator && slug ? { variables: { slug }, fetchPolicy: "no-cache" } : skipToken,
    );

    let content;
    if (loading || !router.isReady) {
        content = <Text role="status">Loading form…</Text>;
    } else if (error) {
        content = <Text role="alert">{error.message}</Text>;
    } else if (!data?.series) {
        content = <Text role="alert">Series not found.</Text>;
    } else {
        content = <SeriesEditor key={data.series.id} target={data.series} />;
    }

    return (
        <>
            <SEO title="Edit series" />
            <ModeratorGate>{content}</ModeratorGate>
        </>
    );
}
