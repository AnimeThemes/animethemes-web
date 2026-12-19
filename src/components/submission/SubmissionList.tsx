import { useEffect, useRef, useState } from "react";
import styled from "styled-components";

import { useQuery } from "@apollo/client/react";
import { faMagnifyingGlass } from "@fortawesome/free-solid-svg-icons";
import { useDebounce } from "ahooks";

import { Column, Row } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { Card } from "@/components/card/Card";
import { SubmissionSummaryCard, SubmissionSummaryHeader } from "@/components/card/SubmissionSummaryCard";
import { Input } from "@/components/form";
import { Listbox, ListboxOption } from "@/components/listbox/Listbox";
import { submissionStatuses } from "@/components/submission/Moderation";
import { Text } from "@/components/text/Text";
import { graphql } from "@/graphql/generated";
import type { AnimeSubmissionFilterInput, AnimeSubmissionSort, SubmissionStatus } from "@/graphql/generated/graphql";

const submissionsQuery = graphql(`
    query ModerationSubmissions(
        $pagination: PaginationInput
        $filter: AnimeSubmissionFilterInput
        $sort: [AnimeSubmissionSort!]!
    ) {
        animeSubmissions(pagination: $pagination, filter: $filter, sort: $sort) {
            nodes {
                id
                ...SubmissionSummaryCardAnimeSubmission
            }
            pageInfo {
                endCursor
                hasNextPage
            }
        }
    }
`);

const SubmissionTableViewport = styled.div`
    min-width: 0;
    overflow-x: auto;
`;

const SubmissionTable = styled(Column)`
    min-width: 60rem;
`;

const submissionSorts: Partial<Record<AnimeSubmissionSort, string>> = {
    CREATED_AT_DESC: "Newest",
    CREATED_AT: "Oldest",
    RANDOM: "Random",
};

export function SubmissionList({ animeId }: { animeId?: number }) {
    const [status, setStatus] = useState<SubmissionStatus | null>(null);
    const [sort, setSort] = useState<AnimeSubmissionSort>("CREATED_AT_DESC");
    const [search, setSearch] = useState("");

    const title = useDebounce(search.trim(), { wait: 300 });

    return (
        <Column style={{ "--gap": "24px" }}>
            <Row $wrap style={{ "--justify-content": "space-between", "--align-items": "center", "--gap": "16px" }}>
                <Input
                    icon={faMagnifyingGlass}
                    value={search}
                    onChange={setSearch}
                    inputProps={{
                        placeholder: "Search",
                        onKeyDown: (event) => {
                            if (event.key === "Enter") event.preventDefault();
                        },
                    }}
                />
                <Row $wrap style={{ "--gap": "16px", marginLeft: "auto" }}>
                    <Listbox
                        value={status}
                        onValueChange={(value) => setStatus(value as SubmissionStatus | null)}
                        nullable
                        resettable
                    >
                        <ListboxOption value={null}>All</ListboxOption>
                        {Object.entries(submissionStatuses).map(([value, label]) => (
                            <ListboxOption key={value} value={value}>{label}</ListboxOption>
                        ))}
                    </Listbox>
                    <Listbox
                        value={sort}
                        onValueChange={(value) => setSort(value as AnimeSubmissionSort)}
                    >
                        {Object.entries(submissionSorts).map(([value, label]) => (
                            <ListboxOption key={value} value={value}>{label}</ListboxOption>
                        ))}
                    </Listbox>
                </Row>
            </Row>
            <SubmissionResults
                key={JSON.stringify([animeId, status, title, sort])}
                filter={{
                    status: status ?? undefined,
                    animeId,
                    titleLike: title ? `%${title}%` : undefined,
                }}
                sort={sort}
            />
        </Column>
    );
}

function SubmissionResults({ filter, sort }: { filter: AnimeSubmissionFilterInput; sort: AnimeSubmissionSort }) {
    const { data, loading, error, fetchMore } = useQuery(submissionsQuery, {
        variables: {
            filter,
            sort: [sort],
            pagination: {
                first: 20
            },
        },
        fetchPolicy: "no-cache",
    });

    const bottom = useRef<HTMLDivElement>(null);
    const requestedCursor = useRef<string | null>(null);
    const [paginationError, setPaginationError] = useState<string>();
    const submissions = data?.animeSubmissions;
    const cursor = submissions?.pageInfo.endCursor;
    const hasNextPage = submissions?.pageInfo.hasNextPage;

    useEffect(() => {
        if (!bottom.current || loading || error || paginationError || !hasNextPage || !cursor) {
            return;
        }

        const observer = new IntersectionObserver(
            ([entry]) => {
                if (!entry.isIntersecting || requestedCursor.current === cursor) return;

                requestedCursor.current = cursor;
                void fetchMore({
                    variables: {
                        pagination: {
                            first: 20,
                            after: cursor,
                        }
                    },
                    updateQuery: (previous, { fetchMoreResult }) => ({
                        animeSubmissions: {
                            ...fetchMoreResult.animeSubmissions,
                            nodes: [
                                ...previous.animeSubmissions.nodes,
                                ...fetchMoreResult.animeSubmissions.nodes,
                            ],
                        },
                    }),
                }).catch((error: unknown) => {
                    setPaginationError(error instanceof Error ? error.message : "Unable to load more submissions.");
                });
            },
            { rootMargin: "200px" },
        );

        observer.observe(bottom.current);

        return () => observer.disconnect();
    }, [loading, error, paginationError, hasNextPage, cursor, fetchMore]);

    return (
        <Column style={{ "--gap": "12px" }}>
            {loading && !submissions ? (
                <Text role="status">Loading submissions…</Text>
            ) : error ? (
                <Text role="alert" color="text-warning">{error.message}</Text>
            ) : submissions?.nodes.length ? (
                <SubmissionTableViewport>
                    <SubmissionTable style={{ "--gap": "12px" }}>
                        <SubmissionSummaryHeader />
                        {submissions.nodes.map((submission) => (
                            <SubmissionSummaryCard key={submission.id} submission={submission} />
                        ))}
                    </SubmissionTable>
                </SubmissionTableViewport>
            ) : (
                <Card>
                    <Text>No submissions found.</Text>
                </Card>
            )}
            {hasNextPage && <div ref={bottom} style={{ minHeight: 1 }} aria-hidden="true" />}
            {loading && submissions && <Text role="status">Loading more submissions…</Text>}
            {paginationError && (
                <Row style={{ "--align-items": "center", "--gap": "12px" }}>
                    <Text role="alert" color="text-warning">
                        {paginationError}
                    </Text>
                    <Button
                        type="button"
                        onClick={() => {
                            requestedCursor.current = null;
                            setPaginationError(undefined);
                        }}
                    >
                        Retry
                    </Button>
                </Row>
            )}
        </Column>
    );
}
