import { useState } from "react";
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
import { SubmissionTypeFilter } from "@/components/submission/SubmissionTypeFilter";
import { submissionStatusLabels } from "@/components/tag/SubmissionStatusBadge";
import { Text } from "@/components/text/Text";
import { graphql } from "@/graphql/generated";
import type {
    SubmissionFilterInput,
    SubmissionSort,
    SubmissionStatus,
    SubmissionType,
} from "@/graphql/generated/graphql";
import useAuth from "@/hooks/useAuth";
import useInfiniteScroll from "@/hooks/useInfiniteScroll";

const submissionsQuery = graphql(`
    query ModerationSubmissions(
        $pagination: PaginationInput
        $filter: SubmissionFilterInput
        $sort: [SubmissionSort!]!
    ) {
        submissions(pagination: $pagination, filter: $filter, sort: $sort) {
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
`);

const submissionModeratorsQuery = graphql(`
    query SubmissionListModerators {
        users(filter: { isModerator: true }, pagination: { first: 100 }) {
            nodes {
                id
                name
            }
        }
    }
`);

const PAGE_SIZE = 20;

const submissionSortLabels: Partial<Record<SubmissionSort, string>> = {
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

interface SubmissionListProps {
    animeId?: number;
    artistId?: number;
}

export function SubmissionList({ animeId, artistId }: SubmissionListProps) {
    const { me } = useAuth();
    let fixedType: SubmissionType | null = null;
    if (animeId !== undefined) {
        fixedType = "ANIME";
    } else if (artistId !== undefined) {
        fixedType = "ARTIST";
    }
    const [selectedType, setSelectedType] = useState<SubmissionType | null>(null);
    const type = fixedType ?? selectedType;
    const [status, setStatus] = useState<SubmissionStatus | null>(null);
    const [moderatorId, setModeratorId] = useState<number | null>(null);
    const [sort, setSort] = useState<SubmissionSort>("CREATED_AT_DESC");
    const [search, setSearch] = useState("");
    const debouncedSearch = useDebounce(search.trim(), { wait: 300 });
    const moderators = useQuery(submissionModeratorsQuery, { fetchPolicy: "cache-first" }).data?.users.nodes ?? [];

    const filter: SubmissionFilterInput = {
        type: type ?? undefined,
        status: status ?? undefined,
        animeId,
        artistId,
        moderatorId: moderatorId ?? undefined,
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
                    {fixedType === null && <SubmissionTypeFilter value={selectedType} onChange={setSelectedType} />}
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
                    <Listbox
                        aria-label="Moderator"
                        value={moderatorId?.toString() ?? null}
                        onValueChange={(value) => setModeratorId(value === null ? null : Number(value))}
                        nullable
                        resettable
                    >
                        <ListboxOption value={null}>Any moderator</ListboxOption>
                        {me && <ListboxOption value={String(me.id)}>Assigned to me</ListboxOption>}
                        {moderators
                            .filter((moderator) => moderator.id !== me?.id)
                            .map((moderator) => (
                                <ListboxOption key={moderator.id} value={String(moderator.id)}>
                                    {moderator.name}
                                </ListboxOption>
                            ))}
                    </Listbox>
                    <Listbox value={sort} onValueChange={(value) => setSort(value as SubmissionSort)}>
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

function SubmissionResults({ filter, sort }: { filter: SubmissionFilterInput; sort: SubmissionSort }) {
    const { data, loading, error, fetchMore } = useQuery(submissionsQuery, {
        variables: { filter, sort: [sort], pagination: { first: PAGE_SIZE } },
        fetchPolicy: "no-cache",
    });
    const submissions = data?.submissions;
    const { loadMoreRef, paginationError, retry } = useInfiniteScroll({
        cursor: submissions?.pageInfo.endCursor,
        enabled: !loading && !error && !!submissions?.pageInfo.hasNextPage,
        loadMore: (cursor) =>
            fetchMore({
                variables: { pagination: { first: PAGE_SIZE, after: cursor } },
                updateQuery: (previous, { fetchMoreResult }) => ({
                    submissions: {
                        ...fetchMoreResult.submissions,
                        nodes: [...previous.submissions.nodes, ...fetchMoreResult.submissions.nodes],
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
                    <SubmissionSummaryHeader type={filter.type ?? undefined} />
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
