import { skipToken, useQuery } from "@apollo/client/react";

import { Column } from "@/components/box/Flex";
import { Card } from "@/components/card/Card";
import { MultilineText } from "@/components/text/MultilineText";
import { Text } from "@/components/text/Text";
import { graphql } from "@/graphql/generated";
import useAuth from "@/hooks/useAuth";

const animeModNotesQuery = graphql(`
    query AnimeModNotes($slug: String!) {
        anime(slug: $slug) {
            id
            modNotes
        }
    }
`);

export function AnimeModNotes({ slug }: { slug: string }) {
    const { permissions } = useAuth();
    const { data } = useQuery(
        animeModNotesQuery,
        permissions?.isModerator ? { variables: { slug }, fetchPolicy: "no-cache" } : skipToken,
    );
    const notes = data?.anime?.modNotes;

    if (!permissions?.isModerator || !notes) {
        return null;
    }

    return (
        <Card>
            <Column style={{ "--gap": "8px" }}>
                <Text variant="small" color="text-muted">
                    Moderator notes
                </Text>
                <MultilineText>{notes}</MultilineText>
            </Column>
        </Card>
    );
}
