import { useQuery } from "@apollo/client/react";

import { Column } from "@/components/box/Flex";
import { Table, TableBody, TableCell, TableHead, TableHeadCell, TableRow } from "@/components/table/Table";
import { MultilineText } from "@/components/text/MultilineText";
import { Text } from "@/components/text/Text";
import { graphql } from "@/graphql/generated";
import type { SubmissionListDetailsQuery, SubmissionType } from "@/graphql/generated/graphql";

const SUBMISSION_DETAILS_QUERY = graphql(`
    query SubmissionListDetails($id: Int!) {
        submission(id: $id) {
            id
            type
            changedFields
            sources
            moderatorNotes
            synonyms {
                id
                __typename
            }
            resources {
                id
                __typename
            }
            themes {
                id
                __typename
            }
            entries {
                id
                __typename
            }
            songStaffs {
                id
                __typename
            }
            songs {
                id
                __typename
            }
            artists {
                id
                __typename
            }
            groups {
                id
                __typename
            }
            series {
                id
                __typename
            }
            studios {
                id
                __typename
            }
            animeSeries {
                id
                __typename
            }
            animeStudios {
                id
                __typename
            }
            artistMembers {
                id
                __typename
            }
            images {
                id
                __typename
            }
        }
    }
`);

type CountedChanges = keyof Omit<
    NonNullable<SubmissionListDetailsQuery["submission"]>,
    "__typename" | "id" | "type" | "changedFields" | "sources" | "moderatorNotes" | "images"
>;

const SUBMISSION_COUNTS: Record<SubmissionType, Array<[label: string, key: CountedChanges]>> = {
    ANIME: [
        ["Synonyms", "synonyms"],
        ["Resources", "resources"],
        ["Themes", "themes"],
        ["Entries", "entries"],
        ["Songs", "songs"],
        ["Artists", "artists"],
        ["Groups", "groups"],
        ["Song staff", "songStaffs"],
        ["Series", "series"],
        ["Series links", "animeSeries"],
        ["Studios", "studios"],
        ["Studio links", "animeStudios"],
    ],
    ARTIST: [
        ["Synonyms", "synonyms"],
        ["Resources", "resources"],
        ["Artists", "artists"],
        ["Members", "artistMembers"],
    ],
};

export function SubmissionSummaryTable({ id }: { id: number }) {
    const { data, loading, error } = useQuery(SUBMISSION_DETAILS_QUERY, {
        variables: { id },
        fetchPolicy: "no-cache",
    });
    const submission = data?.submission;

    if (loading)
        return (
            <Text block role="status">
                Loading details…
            </Text>
        );
    if (error)
        return (
            <Text block role="alert" color="text-warning">
                {error.message}
            </Text>
        );
    if (!submission) return null;

    const counts = [
        ["Changed fields", submission.changedFields.length],
        ...SUBMISSION_COUNTS[submission.type].map(([label, key]) => [label, submission[key].length] as const),
        ["Images", submission.images.length],
    ];

    return (
        <>
            <Column style={{ "--gap": "8px" }}>
                <Text variant="h2">Sources</Text>
                <MultilineText>
                    {submission.sources || (
                        <Text color="text-muted" style={{ fontStyle: "italic" }}>
                            No sources provided.
                        </Text>
                    )}
                </MultilineText>
            </Column>
            <Column style={{ "--gap": "8px" }}>
                <Text variant="h2">Moderator notes</Text>
                <MultilineText>
                    {submission.moderatorNotes || (
                        <Text color="text-muted" style={{ fontStyle: "italic" }}>
                            No moderator notes.
                        </Text>
                    )}
                </MultilineText>
            </Column>
            <Table style={{ "--columns": "1fr 1fr" }}>
                <TableHead>
                    <TableHeadCell>Changes</TableHeadCell>
                    <TableHeadCell>Count</TableHeadCell>
                </TableHead>
                <TableBody>
                    {counts.map(([label, count]) => (
                        <TableRow key={label}>
                            <TableCell>{label}</TableCell>
                            <TableCell>{count}</TableCell>
                        </TableRow>
                    ))}
                </TableBody>
            </Table>
        </>
    );
}
