import styled from "styled-components";

import type { SubmissionStatus } from "@/graphql/generated/graphql";
import theme from "@/theme";

export const submissionStatuses: Record<SubmissionStatus, string> = {
    PENDING: "Pending",
    REJECTED: "Rejected",
    PARTIALLY_ACCEPTED: "Partially accepted",
    ACCEPTED: "Accepted",
};

const colors: Record<SubmissionStatus, keyof typeof theme.colors> = {
    PENDING: "text",
    REJECTED: "text-warning",
    PARTIALLY_ACCEPTED: "text-primary",
    ACCEPTED: "text-primary",
};

const Status = styled.span<{ $status: SubmissionStatus }>`
    display: inline-flex;
    align-items: center;
    width: fit-content;
    padding: 4px 10px;
    border-radius: 999px;
    font-size: 0.8rem;
    font-weight: 600;
    color: ${({ $status }) => theme.colors[colors[$status]]};
    background-color: ${theme.colors["solid-on-card"]};
`;

export function SubmissionStatusBadge({ status }: { status: SubmissionStatus }) {
    return <Status $status={status}>{submissionStatuses[status]}</Status>;
}
