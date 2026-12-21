import { useRouter } from "next/router";

import { skipToken, useQuery } from "@apollo/client/react";

import { LoginGate } from "@/components/auth/LoginGate";
import { Card } from "@/components/card/Card";
import { ArtistEditor, type EditableArtist } from "@/components/editor/ArtistEditor";
import { toArtistChoice, toArtistDetails } from "@/components/form/ArtistForm";
import { SEO } from "@/components/seo/SEO";
import { Text } from "@/components/text/Text";
import { graphql } from "@/graphql/generated";
import type { ArtistEditPageQuery } from "@/graphql/generated/graphql";
import useAuth from "@/hooks/useAuth";

const ARTIST_EDIT_PAGE_QUERY = graphql(`
    query ArtistEditPage($slug: String!) {
        artist(slug: $slug) {
            ...ArtistFormArtist
            ...ArtistFormArtistDetails
            id
        }
    }
`);

export function getServerSideProps() {
    return { props: { contentMaxWidth: 1440 } };
}

function toEditableArtist(artist: NonNullable<ArtistEditPageQuery["artist"]>): EditableArtist {
    const choice = toArtistChoice(artist);
    const details = toArtistDetails(artist);

    return {
        ...choice,
        ...details,
        original: { name: choice.name, slug: choice.slug, information: details.information },
        images: [],
        removedMemberIds: [],
        removedResourceIds: [],
        removedSynonymIds: [],
    };
}

export default function ArtistEditPage() {
    const router = useRouter();
    const { me, permissions, isLoading } = useAuth();
    const isModerator = permissions?.isModerator ?? false;
    const canOpenEditor = isModerator || permissions?.canCreateSubmission.allow;
    const slug = typeof router.query.artistSlug === "string" ? router.query.artistSlug : undefined;

    const { data, loading, error } = useQuery(
        ARTIST_EDIT_PAGE_QUERY,
        me && canOpenEditor && slug ? { variables: { slug }, fetchPolicy: "no-cache" } : skipToken,
    );

    let content;

    if (!router.isReady || (!me && isLoading) || loading) {
        content = <Text role="status">Loading form…</Text>;
    } else if (!me) {
        content = (
            <Card>
                <LoginGate />
            </Card>
        );
    } else if (!canOpenEditor) {
        content = (
            <Card $color="text-warning">
                <Text role="alert">
                    {permissions?.canCreateSubmission.reason ?? "You do not have permission to create a submission."}
                </Text>
            </Card>
        );
    } else if (error) {
        content = <Text role="alert">{error.message}</Text>;
    } else if (!data?.artist) {
        content = <Text role="alert">Artist not found.</Text>;
    } else {
        const artist = toEditableArtist(data.artist);

        content = <ArtistEditor key={`${artist.id}:${me.id}`} target={artist} isModerator={isModerator} />;
    }

    return (
        <>
            <SEO title="Edit artist" />
            {content}
        </>
    );
}
