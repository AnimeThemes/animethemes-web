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
import { submissionStatusLabels } from "@/components/tag/SubmissionStatusBadge";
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

const PAGE_SIZE = 20;

const submissionSortLabels: Partial<Record<AnimeSubmissionSort, string>> = {
    CREATED_AT_DESC: "Newest",
    CREATED_AT: "Oldest",
    RANDOM: "Random",
};

const SubmissionTableViewport = styled.div`
    min-width: 0;
    overflow-x: auto;
`;

const SubmissionTable = styled(Column)`
    --gap: 12px;
    min-width: 60rem;
`;

export function SubmissionList({ animeId }: { animeId?: number }) {
    const [status, setStatus] = useState<SubmissionStatus | null>(null);
    const [sort, setSort] = useState<AnimeSubmissionSort>("CREATED_AT_DESC");
    const [search, setSearch] = useState("");
    const debouncedSearch = useDebounce(search.trim(), { wait: 300 });

    const filter: AnimeSubmissionFilterInput = {
        status: status ?? undefined,
        animeId,
        titleLike: debouncedSearch ? `%${debouncedSearch}%` : undefined,
    };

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
                        {Object.entries(submissionStatusLabels).map(([value, label]) => (
                            <ListboxOption key={value} value={value}>
                                {label}
                            </ListboxOption>
                        ))}
                    </Listbox>
                    <Listbox value={sort} onValueChange={(value) => setSort(value as AnimeSubmissionSort)}>
                        {Object.entries(submissionSortLabels).map(([value, label]) => (
                            <ListboxOption key={value} value={value}>
                                {label}
                            </ListboxOption>
                        ))}
                    </Listbox>
                </Row>
            </Row>
            {/* Remount on filter change to reset pagination state. */}
            <SubmissionResults key={JSON.stringify([filter, sort])} filter={filter} sort={sort} />
        </Column>
    );
}

function SubmissionResults({ filter, sort }: { filter: AnimeSubmissionFilterInput; sort: AnimeSubmissionSort }) {
    const { data, loading, error, fetchMore } = useQuery(submissionsQuery, {
        variables: { filter, sort: [sort], pagination: { first: PAGE_SIZE } },
        fetchPolicy: "no-cache",
    });
    const submissions = data?.animeSubmissions;
    const { loadMoreRef, paginationError, retry } = useInfiniteScroll({
        cursor: submissions?.pageInfo.endCursor,
        enabled: !loading && !error && !!submissions?.pageInfo.hasNextPage,
        loadMore: (cursor) =>
            fetchMore({
                variables: { pagination: { first: PAGE_SIZE, after: cursor } },
                updateQuery: (previous, { fetchMoreResult }) => ({
                    animeSubmissions: {
                        ...fetchMoreResult.animeSubmissions,
                        nodes: [...previous.animeSubmissions.nodes, ...fetchMoreResult.animeSubmissions.nodes],
                    },
                }),
            }),
    });

    let content;
    if (loading && !submissions) {
        content = <Text role="status">Loading submissions…</Text>;
    } else if (error) {
        content = (
            <Text role="alert" color="text-warning">
                {error.message}
            </Text>
        );
    } else if (submissions?.nodes.length) {
        content = (
            <SubmissionTableViewport>
                <SubmissionTable>
                    <SubmissionSummaryHeader />
                    {submissions.nodes.map((submission) => (
                        <SubmissionSummaryCard key={submission.id} submission={submission} />
                    ))}
                </SubmissionTable>
            </SubmissionTableViewport>
        );
    } else {
        content = (
            <Card>
                <Text>No submissions found.</Text>
            </Card>
        );
    }

    return (
        <Column style={{ "--gap": "12px" }}>
            {content}
            {submissions?.pageInfo.hasNextPage && <div ref={loadMoreRef} style={{ minHeight: 1 }} aria-hidden="true" />}
            {loading && submissions && <Text role="status">Loading more submissions…</Text>}
            {paginationError && (
                <Row style={{ "--align-items": "center", "--gap": "12px" }}>
                    <Text role="alert" color="text-warning">
                        {paginationError}
                    </Text>
                    <Button type="button" onClick={retry}>
                        Retry
                    </Button>
                </Row>
            )}
        </Column>
    );
}

/** Calls `loadMore` once per cursor when the sentinel element scrolls into view. */
function useInfiniteScroll({
    cursor,
    enabled,
    loadMore,
}: {
    cursor: string | null | undefined;
    enabled: boolean;
    loadMore: (cursor: string) => Promise<unknown>;
}) {
    const loadMoreRef = useRef<HTMLDivElement>(null);
    const requestedCursor = useRef<string | null>(null);
    const loadMoreLatest = useRef(loadMore);
    const [paginationError, setPaginationError] = useState<string>();

    useEffect(() => {
        loadMoreLatest.current = loadMore;
    });

    useEffect(() => {
        const sentinel = loadMoreRef.current;
        if (!sentinel || !enabled || paginationError || !cursor) return;

        const observer = new IntersectionObserver(
            ([entry]) => {
                if (!entry.isIntersecting || requestedCursor.current === cursor) return;

                requestedCursor.current = cursor;
                loadMoreLatest.current(cursor).catch((error: unknown) => {
                    setPaginationError(error instanceof Error ? error.message : "Unable to load more submissions.");
                });
            },
            { rootMargin: "200px" },
        );
        observer.observe(sentinel);

        return () => observer.disconnect();
    }, [enabled, paginationError, cursor]);

    function retry() {
        requestedCursor.current = null;
        setPaginationError(undefined);
    }

    return { loadMoreRef, paginationError, retry };
}
