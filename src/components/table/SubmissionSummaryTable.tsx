import { useQuery } from "@apollo/client/react";

import { Column } from "@/components/box/Flex";
import { Table, TableBody, TableCell, TableHead, TableHeadCell, TableRow } from "@/components/table/Table";
import { MultilineText } from "@/components/text/MultilineText";
import { Text } from "@/components/text/Text";
import { graphql } from "@/graphql/generated";

const SUBMISSION_DETAILS_QUERY = graphql(`
    query SubmissionListDetails($id: Int!) {
        submission(id: $id) {
            id
            type
            changedFields
            sources
            moderatorNotes
            synonyms {
                __typename
            }
            resources {
                __typename
            }
            themes {
                __typename
            }
            entries {
                __typename
            }
            songStaffs {
                __typename
            }
            series {
                __typename
            }
            studios {
                __typename
            }
            artistMembers {
                __typename
            }
            images {
                __typename
            }
        }
    }
`);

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

    const counts =
        submission.type === "ARTIST"
            ? [
                  ["Changed fields", submission.changedFields.length],
                  ["Synonyms", submission.synonyms.length],
                  ["Resources", submission.resources.length],
                  ["Members", submission.artistMembers.length],
                  ["Images", submission.images.length],
              ]
            : [
                  ["Changed fields", submission.changedFields.length],
                  ["Synonyms", submission.synonyms.length],
                  ["Resources", submission.resources.length],
                  ["Themes", submission.themes.length],
                  ["Entries", submission.entries.length],
                  ["Song staff", submission.songStaffs.length],
                  ["Series", submission.series.length],
                  ["Studios", submission.studios.length],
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
