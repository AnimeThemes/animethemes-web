import { useState } from "react";
import styled from "styled-components";
import { useRouter } from "next/router";

import { NetworkStatus } from "@apollo/client";
import { useQuery } from "@apollo/client/react";

import { Column, Row } from "@/components/box/Flex";
import { Card } from "@/components/card/Card";
import { SubmissionSummaryCard, SubmissionSummaryHeader } from "@/components/card/SubmissionSummaryCard";
import { SEO } from "@/components/seo/SEO";
import { SubmissionTypeFilter } from "@/components/submission/SubmissionTypeFilter";
import { Text } from "@/components/text/Text";
import { InfiniteListFooter } from "@/components/user/InfiniteListFooter";
import { graphql } from "@/graphql/generated";
import type { SubmissionType } from "@/graphql/generated/graphql";
import useInfiniteScroll from "@/hooks/useInfiniteScroll";

const PAGE_SIZE = 20;

const USER_SUBMISSIONS_PAGE_QUERY = graphql(`
    query UserSubmissionsPage($name: String!, $type: SubmissionType, $pagination: PaginationInput) {
        user(name: $name) {
            id
            name
            submissions(pagination: $pagination, type: $type, sort: [CREATED_AT_DESC]) {
                nodes {
                    id
                    ...SubmissionSummaryCardSubmission
                }
                pageInfo {
                    endCursor
                    hasNextPage
                }
            }
        }
    }
`);

const SubmissionTableViewport = styled.div`
    min-width: 0;
    overflow-x: auto;
`;

const SubmissionTable = styled(Column)`
    --gap: 12px;
    min-width: 52rem;
`;

export default function UserSubmissionsPage() {
    const router = useRouter();
    const username = typeof router.query.username === "string" ? router.query.username : "";
    const [type, setType] = useState<SubmissionType | null>(null);

    return (
        <>
            <SEO title={username ? `${username}'s submissions` : "Submissions"} />
            <Column style={{ "--gap": "24px" }}>
                <Row $wrap style={{ "--justify-content": "space-between", "--align-items": "center", "--gap": "16px" }}>
                    <Text variant="h1">{username ? `${username}'s submissions` : "Submissions"}</Text>
                    <SubmissionTypeFilter value={type} onChange={setType} />
                </Row>
                <UserSubmissionResults key={type ?? "all"} username={username} type={type} />
            </Column>
        </>
    );
}

function UserSubmissionResults({ username, type }: { username: string; type: SubmissionType | null }) {
    const { data, error, networkStatus, fetchMore } = useQuery(USER_SUBMISSIONS_PAGE_QUERY, {
        variables: { name: username, type, pagination: { first: PAGE_SIZE } },
        skip: !username,
        fetchPolicy: "no-cache",
        notifyOnNetworkStatusChange: true,
    });
    const submissions = data?.user?.submissions;

    const { loadMoreRef, paginationError, retry } = useInfiniteScroll({
        cursor: submissions?.pageInfo.endCursor,
        enabled: networkStatus === NetworkStatus.ready && !!submissions?.pageInfo.hasNextPage,
        loadMore: (cursor) =>
            fetchMore({
                variables: { pagination: { first: PAGE_SIZE, after: cursor } },
                updateQuery: (previous, { fetchMoreResult }) => {
                    if (!previous.user || !fetchMoreResult.user) return previous;

                    return {
                        user: {
                            ...fetchMoreResult.user,
                            submissions: {
                                ...fetchMoreResult.user.submissions,
                                nodes: [...previous.user.submissions.nodes, ...fetchMoreResult.user.submissions.nodes],
                            },
                        },
                    };
                },
            }),
    });

    let content;
    if (!data && !error) {
        content = <Text role="status">Loading submissions…</Text>;
    } else if (error) {
        content = (
            <Text role="alert" color="text-warning">
                {error.message}
            </Text>
        );
    } else if (!data?.user) {
        content = <Text>This user does not exist.</Text>;
    } else if (submissions?.nodes.length) {
        content = (
            <SubmissionTableViewport>
                <SubmissionTable>
                    <SubmissionSummaryHeader hideModerator type={type ?? undefined} />
                    {submissions.nodes.map((submission) => (
                        <SubmissionSummaryCard key={submission.id} submission={submission} hideModerator />
                    ))}
                </SubmissionTable>
            </SubmissionTableViewport>
        );
    } else {
        content = (
            <Card>
                <Text>No submissions yet.</Text>
            </Card>
        );
    }

    return (
        <Column style={{ "--gap": "24px" }}>
            {content}
            <InfiniteListFooter
                loadMoreRef={loadMoreRef}
                hasNextPage={!!submissions?.pageInfo.hasNextPage}
                isLoadingMore={networkStatus === NetworkStatus.fetchMore}
                paginationError={paginationError}
                retry={retry}
            />
        </Column>
    );
}
