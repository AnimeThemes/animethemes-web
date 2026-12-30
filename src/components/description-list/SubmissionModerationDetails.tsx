import type { ReactNode } from "react";

import { Column } from "@/components/box/Flex";
import { SubmissionEntityCard } from "@/components/submission/SubmissionEntityCard";
import { SubmissionStatusBadge } from "@/components/tag/SubmissionStatusBadge";
import { MultilineText } from "@/components/text/MultilineText";
import { Text } from "@/components/text/Text";
import type { ReviewSubmission } from "@/utils/submissionReview";
import { SUBMISSION_TYPES } from "@/utils/submissionTypes";

function DetailItem({ label, children }: { label: string; children: ReactNode }) {
    return (
        <Column style={{ "--gap": "6px" }}>
            <Text color="text-muted" variant="small">
                {label}
            </Text>
            {children}
        </Column>
    );
}

interface SubmissionModerationDetailsProps {
    submission: ReviewSubmission;
    canModerate: boolean;
}

export function SubmissionModerationDetails({ submission, canModerate }: SubmissionModerationDetailsProps) {
    return (
        <Column style={{ "--gap": "20px" }}>
            <Text variant="h2">Moderation</Text>
            <DetailItem label={`Linked ${SUBMISSION_TYPES[submission.type].label.toLowerCase()}`}>
                <SubmissionEntityCard submission={submission} />
            </DetailItem>
            {canModerate && (
                <DetailItem label="Assigned moderator">
                    <Text>{submission.moderator?.name || "Unassigned"}</Text>
                </DetailItem>
            )}
            <DetailItem label="Status">
                <SubmissionStatusBadge status={submission.status} />
            </DetailItem>
            <DetailItem label="Moderator notes">
                <MultilineText>
                    {submission.moderatorNotes || <Text color="text-muted">No moderator notes.</Text>}
                </MultilineText>
            </DetailItem>
            <Text variant="small" color="text-muted">
                {submission.status === "PENDING"
                    ? canModerate
                        ? "Lock this submission to start reviewing it."
                        : "You can edit your changes until a moderator locks the submission."
                    : submission.status === "LOCKED"
                      ? "This submission is locked while a moderator reviews it."
                      : "This submission is closed and can only be viewed."}
            </Text>
        </Column>
    );
}
