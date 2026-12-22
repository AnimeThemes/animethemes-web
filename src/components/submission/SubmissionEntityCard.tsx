import type { ReactNode } from "react";

import { AnimeSummaryCard } from "@/components/card/AnimeSummaryCard";
import { ArtistSummaryCard } from "@/components/card/ArtistSummaryCard";
import { Text } from "@/components/text/Text";
import type { SubmissionType } from "@/graphql/generated/graphql";
import type { ReviewSubmission } from "@/utils/submissionReview";

const ENTITY_CARDS: Record<SubmissionType, (submission: ReviewSubmission) => ReactNode> = {
    ANIME: (submission) => submission.anime && <AnimeSummaryCard anime={submission.anime} />,
    ARTIST: (submission) => submission.artist && <ArtistSummaryCard artist={submission.artist} />,
};

export function SubmissionEntityCard({ submission }: { submission: ReviewSubmission }) {
    return ENTITY_CARDS[submission.type](submission) || <Text color="text-muted">Unlinked</Text>;
}
