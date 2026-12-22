import styled from "styled-components";

import type { SubmissionStatus } from "@/graphql/generated/graphql";
import theme from "@/theme";

export const submissionStatusLabels: Record<SubmissionStatus, string> = {
    PENDING: "Pending",
    REJECTED: "Rejected",
    PARTIALLY_ACCEPTED: "Partially accepted",
    ACCEPTED: "Accepted",
    LOCKED: "Locked",
};

const statusColors: Record<SubmissionStatus, keyof typeof theme.colors> = {
    PENDING: "text",
    REJECTED: "text-warning",
    PARTIALLY_ACCEPTED: "text-primary",
    ACCEPTED: "text-primary",
    LOCKED: "text-muted",
};

const StyledBadge = styled.span<{ $status: SubmissionStatus }>`
    display: inline-flex;
    align-items: center;
    width: fit-content;
    padding: 4px 10px;
    border-radius: 999px;
    font-size: 0.8rem;
    font-weight: 600;
    color: ${({ $status }) => theme.colors[statusColors[$status]]};
    background-color: ${theme.colors["solid-on-card"]};
`;

export function SubmissionStatusBadge({ status }: { status: SubmissionStatus }) {
    return <StyledBadge $status={status}>{submissionStatusLabels[status]}</StyledBadge>;
}
