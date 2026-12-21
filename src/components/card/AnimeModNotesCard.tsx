import { skipToken, useQuery } from "@apollo/client/react";

import { Card } from "@/components/card/Card";
import { MultilineText } from "@/components/text/MultilineText";
import { Text } from "@/components/text/Text";
import { graphql } from "@/graphql/generated";
import useAuth from "@/hooks/useAuth";

const ANIME_MOD_NOTES_CARD_QUERY = graphql(`
    query AnimeModNotesCard($slug: String!) {
        anime(slug: $slug) {
            id
            modNotes
        }
    }
`);

export function AnimeModNotesCard({ slug }: { slug: string }) {
    const { permissions } = useAuth();
    const { data } = useQuery(
        ANIME_MOD_NOTES_CARD_QUERY,
        permissions?.isModerator ? { variables: { slug }, fetchPolicy: "no-cache" } : skipToken,
    );
    const notes = data?.anime?.modNotes;

    if (!permissions?.isModerator || !notes) {
        return null;
    }

    return (
        <>
            <Text variant="h2">Moderator Notes</Text>
            <Card>
                <MultilineText>{notes}</MultilineText>
            </Card>
        </>
    );
}
