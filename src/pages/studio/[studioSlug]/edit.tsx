import { useRouter } from "next/router";

import { skipToken, useQuery } from "@apollo/client/react";

import { ModeratorGate } from "@/components/auth/ModeratorGate";
import { StudioEditor } from "@/components/editor/StudioEditor";
import { SEO } from "@/components/seo/SEO";
import { Text } from "@/components/text/Text";
import { graphql } from "@/graphql/generated";
import useAuth from "@/hooks/useAuth";

const STUDIO_EDIT_PAGE_QUERY = graphql(`
    query StudioEditPage($slug: String!) {
        studio(slug: $slug) {
            ...StudioSummaryCardStudio
            id
            slug
            name
            ...StudioFormStudioDetails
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

export default function StudioEditPage() {
    const router = useRouter();
    const { permissions } = useAuth();
    const slug = typeof router.query.studioSlug === "string" ? router.query.studioSlug : undefined;
    const { data, loading, error } = useQuery(
        STUDIO_EDIT_PAGE_QUERY,
        permissions?.isModerator && slug ? { variables: { slug }, fetchPolicy: "no-cache" } : skipToken,
    );

    let content;
    if (loading || !router.isReady) {
        content = <Text role="status">Loading form…</Text>;
    } else if (error) {
        content = <Text role="alert">{error.message}</Text>;
    } else if (!data?.studio) {
        content = <Text role="alert">Studio not found.</Text>;
    } else {
        content = <StudioEditor key={data.studio.id} target={data.studio} />;
    }

    return (
        <>
            <SEO title="Edit studio" />
            <ModeratorGate>{content}</ModeratorGate>
        </>
    );
}
