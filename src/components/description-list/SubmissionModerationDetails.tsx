import type { ReactNode } from "react";

import { Column } from "@/components/box/Flex";
import { AnimeSummaryCard } from "@/components/card/AnimeSummaryCard";
import { ArtistSummaryCard } from "@/components/card/ArtistSummaryCard";
import { SubmissionStatusBadge } from "@/components/tag/SubmissionStatusBadge";
import { MultilineText } from "@/components/text/MultilineText";
import { Text } from "@/components/text/Text";
import type { ReviewSubmission } from "@/utils/submissionReview";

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

export function SubmissionModerationDetails({ submission }: { submission: ReviewSubmission }) {
    return (
        <Column style={{ "--gap": "20px" }}>
            <Text variant="h2">Moderation</Text>
            {submission.type === "ARTIST" ? (
                <DetailItem label="Linked artist">
                    {submission.artist ? <ArtistSummaryCard artist={submission.artist} /> : <Text>Unlinked</Text>}
                </DetailItem>
            ) : (
                <DetailItem label="Linked anime">
                    {submission.anime ? <AnimeSummaryCard anime={submission.anime} /> : <Text>Unlinked</Text>}
                </DetailItem>
            )}
            <DetailItem label="Assigned moderator">
                <Text>{submission.moderator?.name || "Unassigned"}</Text>
            </DetailItem>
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
                    ? "This submission is read-only for you."
                    : "This submission is closed and can only be viewed."}
            </Text>
        </Column>
    );
}
