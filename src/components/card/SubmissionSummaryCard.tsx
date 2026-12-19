import styled from "styled-components";
import Link from "next/link";
import { useRouter } from "next/router";

import { faChevronDown } from "@fortawesome/free-solid-svg-icons";

import { Column } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { Card } from "@/components/card/Card";
import { SummaryCard } from "@/components/card/SummaryCard2";
import { Icon } from "@/components/icon/Icon";
import { SubmissionSummaryTable } from "@/components/table/SubmissionSummaryTable";
import { SubmissionStatusBadge } from "@/components/tag/SubmissionStatusBadge";
import { Text } from "@/components/text/Text";
import { Collapse } from "@/components/utils/Collapse";
import { type FragmentType, getFragmentData, graphql } from "@/graphql/generated";
import useToggle from "@/hooks/useToggle";
import extractImages from "@/utils/extractImages";

export const SUBMISSION_SUMMARY_CARD_ANIME_SUBMISSION = graphql(`
    fragment SubmissionSummaryCardAnimeSubmission on AnimeSubmission {
        id
        status
        createdAt
        finishedAt
        submitter {
            id
            name
        }
        moderator {
            id
            name
        }
        anime {
            id
            slug
            title {
                romaji
            }
            imagesV2 {
                ...extractImagesImage
            }
        }
        submission {
            id
            title {
                romaji
            }
        }
    }
`);

const SubmissionRow = styled.div`
    display: grid;
    grid-template-columns: 4rem minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr) 9rem repeat(2, minmax(0, 1fr)) 2.5rem;
    align-items: center;
    gap: 16px;
    padding: 0 24px 0 4px;
`;

const SubmissionSurface = styled(Card)`
    padding: 0;
`;

const SubmissionCoverLink = styled(Link)`
    position: relative;
    align-self: stretch;
    min-height: 5.25rem;
`;

const SubmissionCover = styled(SummaryCard.Cover)`
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
`;

const SubmissionDetailsLayout = styled.div`
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 20px 24px 16px 28px;
    cursor: default;
`;

export function SubmissionSummaryHeader() {
    return (
        <SubmissionRow>
            <span aria-hidden="true" />
            {["Anime", "Submitter", "Moderator", "Status", "Submitted at", "Finished at"].map((label) => (
                <Text key={label} variant="small" color="text-muted">
                    {label}
                </Text>
            ))}
        </SubmissionRow>
    );
}

interface SubmissionSummaryCardProps {
    submission: FragmentType<typeof SUBMISSION_SUMMARY_CARD_ANIME_SUBMISSION>;
}

export function SubmissionSummaryCard({ submission: submissionFragment }: SubmissionSummaryCardProps) {
    const submission = getFragmentData(SUBMISSION_SUMMARY_CARD_ANIME_SUBMISSION, submissionFragment);
    const [isExpanded, toggleExpanded] = useToggle();
    const router = useRouter();
    const title = submission.submission?.title.romaji || submission.anime?.title.romaji || "Untitled anime";
    const { smallCover, largeCover } = extractImages(submission.anime?.imagesV2 ?? []);
    const submissionLink = `/submissions/${submission.id}`;
    const animeLink = submission.anime ? `/anime/${submission.anime.slug}` : submissionLink;

    return (
        <SubmissionSurface>
            <SubmissionRow onClick={() => void router.push(submissionLink)} style={{ cursor: "pointer" }}>
                <SubmissionCoverLink href={animeLink} onClick={(event) => event.stopPropagation()}>
                    <SubmissionCover src={smallCover ?? largeCover} alt={title} />
                </SubmissionCoverLink>
                <Column style={{ "--gap": "4px", paddingBlock: 8 }}>
                    <Text
                        as={Link}
                        href={animeLink}
                        link
                        weight="bold"
                        maxLines={2}
                        wrapAnywhere
                        title={title}
                        onClick={(event) => event.stopPropagation()}
                    >
                        {title}
                    </Text>
                    <Text
                        as={Link}
                        href={submissionLink}
                        variant="small"
                        color="text-muted"
                        onClick={(event) => event.stopPropagation()}
                    >
                        #{submission.id}
                        {!submission.anime && " · New"}
                    </Text>
                </Column>
                <Text wrapAnywhere link={!!submission.submitter}>
                    {submission.submitter?.name || "Unknown"}
                </Text>
                <Text wrapAnywhere link={!!submission.moderator}>
                    {submission.moderator?.name || "Unassigned"}
                </Text>
                <SubmissionStatusBadge status={submission.status} />
                <Text variant="small" weight="400">
                    {submission.createdAt}
                </Text>
                <Text variant="small" weight="400">
                    {submission.finishedAt ?? "—"}
                </Text>
                <Button
                    type="button"
                    variant="silent"
                    isCircle
                    title={isExpanded ? "Collapse" : "Expand"}
                    aria-expanded={isExpanded}
                    onClick={(event) => {
                        event.stopPropagation();
                        toggleExpanded();
                    }}
                >
                    <Icon
                        icon={faChevronDown}
                        className={isExpanded ? "fa-rotate-180" : undefined}
                        style={{ transition: "transform 400ms" }}
                    />
                </Button>
            </SubmissionRow>
            <Collapse collapse={!isExpanded}>
                <SubmissionDetailsLayout>
                    <SubmissionSummaryTable id={submission.id} />
                </SubmissionDetailsLayout>
            </Collapse>
        </SubmissionSurface>
    );
}
