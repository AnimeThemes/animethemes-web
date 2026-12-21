import { useQuery } from "@apollo/client/react";

import { graphql } from "@/graphql/generated";

const USE_MODERATORS_QUERY = graphql(`
    query UseModerators {
        users(filter: { isModerator: true }, pagination: { first: 100 }) {
            nodes {
                id
                name
            }
        }
    }
`);

export default function useModerators() {
    const { data, loading, error } = useQuery(USE_MODERATORS_QUERY);

    return { moderators: data?.users.nodes ?? [], loading, error };
}
