import styled from "styled-components";

import { Column } from "@/components/box/Flex";
import {
    type SUBMISSION_SUMMARY_CARD_SUBMISSION,
    SubmissionSummaryCard,
    SubmissionSummaryHeader,
} from "@/components/card/SubmissionSummaryCard";
import type { FragmentType } from "@/graphql/generated";
import type { SubmissionType } from "@/graphql/generated/graphql";

const StyledViewport = styled.div`
    min-width: 0;
    overflow-x: auto;
`;

const StyledTable = styled(Column)<{ $minWidth: string }>`
    --gap: 12px;

    min-width: ${({ $minWidth }) => $minWidth};
`;

interface SubmissionTableProps {
    submissions: Array<{ id: number } & FragmentType<typeof SUBMISSION_SUMMARY_CARD_SUBMISSION>>;
    type?: SubmissionType | null;
    hideModerator?: boolean;
}

export function SubmissionTable({ submissions, type, hideModerator = false }: SubmissionTableProps) {
    return (
        <StyledViewport>
            <StyledTable $minWidth={hideModerator ? "52rem" : "60rem"}>
                <SubmissionSummaryHeader hideModerator={hideModerator} type={type ?? undefined} />
                {submissions.map((submission) => (
                    <SubmissionSummaryCard key={submission.id} submission={submission} hideModerator={hideModerator} />
                ))}
            </StyledTable>
        </StyledViewport>
    );
}
