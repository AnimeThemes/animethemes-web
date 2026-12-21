import styled from "styled-components";
import { useRouter } from "next/router";

import { NetworkStatus } from "@apollo/client";
import { useQuery } from "@apollo/client/react";

import { Column } from "@/components/box/Flex";
import { Card } from "@/components/card/Card";
import PlaylistSummaryCard from "@/components/card/PlaylistSummaryCard";
import { SidebarContainer } from "@/components/container/SidebarContainer";
import { DescriptionList } from "@/components/description-list/DescriptionList";
import { MultiCoverImage } from "@/components/image/MultiCoverImage";
import { SEO } from "@/components/seo/SEO";
import { Text } from "@/components/text/Text";
import { InfiniteListFooter } from "@/components/utils/InfiniteListFooter";
import { graphql } from "@/graphql/generated";
import useInfiniteScroll from "@/hooks/useInfiniteScroll";
import theme from "@/theme";

const PAGE_SIZE = 20;

const StyledDesktopOnly = styled.div`
    @media (max-width: ${theme.breakpoints.mobileMax}) {
        display: none;
    }
`;

const USER_PLAYLISTS_PAGE_QUERY = graphql(`
    query UserPlaylistsPage($name: String!, $pagination: PaginationInput) {
        user(name: $name) {
            id
            name
            playlists(pagination: $pagination, sort: [UPDATED_AT_DESC]) {
                nodes {
                    id
                    ...PlaylistSummaryCardPlaylist
                }
                pageInfo {
                    endCursor
                    hasNextPage
                }
            }
        }
    }
`);

export default function UserPlaylistsPage() {
    const router = useRouter();
    const username = typeof router.query.username === "string" ? router.query.username : "";

    const { data, error, networkStatus, fetchMore } = useQuery(USER_PLAYLISTS_PAGE_QUERY, {
        variables: { name: username, pagination: { first: PAGE_SIZE } },
        skip: !username,
        fetchPolicy: "no-cache",
        notifyOnNetworkStatusChange: true,
    });
    const playlists = data?.user?.playlists;

    const { loadMoreRef, paginationError, retry } = useInfiniteScroll({
        cursor: playlists?.pageInfo.endCursor,
        enabled: networkStatus === NetworkStatus.ready && !!playlists?.pageInfo.hasNextPage,
        loadMore: (cursor) =>
            fetchMore({
                variables: { pagination: { first: PAGE_SIZE, after: cursor } },
                updateQuery: (previous, { fetchMoreResult }) => {
                    if (!previous.user || !fetchMoreResult.user) return previous;

                    return {
                        user: {
                            ...fetchMoreResult.user,
                            playlists: {
                                ...fetchMoreResult.user.playlists,
                                nodes: [...previous.user.playlists.nodes, ...fetchMoreResult.user.playlists.nodes],
                            },
                        },
                    };
                },
            }),
    });

    let content;
    if (!data && !error) {
        content = <Text role="status">Loading playlists…</Text>;
    } else if (error) {
        content = (
            <Text role="alert" color="text-warning">
                {error.message}
            </Text>
        );
    } else if (!data?.user) {
        content = <Text>This user does not exist.</Text>;
    } else if (playlists?.nodes.length) {
        content = playlists.nodes.map((playlist) => <PlaylistSummaryCard key={playlist.id} playlist={playlist} />);
    } else {
        content = (
            <Card>
                <Text>No playlists yet.</Text>
            </Card>
        );
    }

    const owner = data?.user?.name ?? username;

    return (
        <>
            <SEO title={owner ? `${owner}'s Playlists` : "Playlists"} />
            <Text variant="h1">{owner ? `${owner}'s Playlists` : "Playlists"}</Text>
            <SidebarContainer>
                <Column style={{ "--gap": "24px" }}>
                    <StyledDesktopOnly>
                        <MultiCoverImage items={[]} />
                    </StyledDesktopOnly>
                    <DescriptionList>
                        <DescriptionList.Item title="Playlists by">
                            <Text link>{owner}</Text>
                        </DescriptionList.Item>
                    </DescriptionList>
                </Column>
                <Column style={{ "--gap": "16px" }}>
                    {content}
                    <InfiniteListFooter
                        loadMoreRef={loadMoreRef}
                        hasNextPage={!!playlists?.pageInfo.hasNextPage}
                        isLoadingMore={networkStatus === NetworkStatus.fetchMore}
                        paginationError={paginationError}
                        retry={retry}
                    />
                </Column>
            </SidebarContainer>
        </>
    );
}
