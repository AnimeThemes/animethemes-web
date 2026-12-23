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
import type { SubmissionType } from "@/graphql/generated/graphql";
import useToggle from "@/hooks/useToggle";
import extractImages from "@/utils/extractImages";
import { getSubmissionEntity, getSubmissionTitle, SUBMISSION_TYPES } from "@/utils/submissionTypes";

export const SUBMISSION_SUMMARY_CARD_SUBMISSION = graphql(`
    fragment SubmissionSummaryCardSubmission on Submission {
        id
        type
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
        artist {
            id
            slug
            name {
                main
            }
            imagesV2 {
                ...extractImagesImage
            }
        }
        rootChange {
            id
            animeSubmission {
                id
                title {
                    romaji
                }
            }
            artistSubmission {
                id
                name {
                    main
                }
            }
        }
    }
`);

const StyledSubmissionRow = styled.div<{ $hideModerator?: boolean }>`
    display: grid;
    grid-template-columns: ${({ $hideModerator }) =>
        $hideModerator
            ? "4rem minmax(0, 2fr) minmax(0, 1fr) 9rem repeat(2, minmax(0, 1fr)) 2.5rem"
            : "4rem minmax(0, 2fr) minmax(0, 1fr) minmax(0, 1fr) 9rem repeat(2, minmax(0, 1fr)) 2.5rem"};
    align-items: center;
    gap: 16px;
    padding: 0 24px 0 4px;
`;

const StyledSubmissionSurface = styled(Card)`
    padding: 0;
`;

const StyledSubmissionCoverLink = styled(Link)`
    position: relative;
    align-self: stretch;
    min-height: 5.25rem;
`;

const StyledSubmissionCover = styled(SummaryCard.Cover)`
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
`;

const StyledSubmissionDetailsLayout = styled.div`
    display: flex;
    flex-direction: column;
    gap: 16px;
    padding: 20px 24px 16px 28px;
    cursor: default;
`;

export function SubmissionSummaryHeader({
    hideModerator = false,
    type,
}: {
    hideModerator?: boolean;
    type?: SubmissionType;
}) {
    const subject = type ? SUBMISSION_TYPES[type].label : "Subject";
    const labels = hideModerator
        ? [subject, "Submitter", "Status", "Submitted at", "Finished at"]
        : [subject, "Submitter", "Moderator", "Status", "Submitted at", "Finished at"];

    return (
        <StyledSubmissionRow $hideModerator={hideModerator}>
            <span aria-hidden="true" />
            {labels.map((label) => (
                <Text key={label} variant="small" color="text-muted">
                    {label}
                </Text>
            ))}
        </StyledSubmissionRow>
    );
}

interface SubmissionSummaryCardProps {
    submission: FragmentType<typeof SUBMISSION_SUMMARY_CARD_SUBMISSION>;
    hideModerator?: boolean;
}

export function SubmissionSummaryCard({
    submission: submissionFragment,
    hideModerator = false,
}: SubmissionSummaryCardProps) {
    const submission = getFragmentData(SUBMISSION_SUMMARY_CARD_SUBMISSION, submissionFragment);
    const [isExpanded, toggleExpanded] = useToggle();
    const router = useRouter();
    const entity = getSubmissionEntity(submission);
    const title = getSubmissionTitle(submission);
    const { smallCover, largeCover } = extractImages(entity?.imagesV2 ?? []);
    const submissionLink = `/submissions/${submission.id}`;
    const entityLink = entity ? SUBMISSION_TYPES[submission.type].entityHref(entity.slug) : submissionLink;

    return (
        <StyledSubmissionSurface>
            <StyledSubmissionRow
                $hideModerator={hideModerator}
                onClick={() => void router.push(submissionLink)}
                style={{ cursor: "pointer" }}
            >
                <StyledSubmissionCoverLink href={entityLink} onClick={(event) => event.stopPropagation()}>
                    <StyledSubmissionCover src={smallCover ?? largeCover} alt={title} />
                </StyledSubmissionCoverLink>
                <Column style={{ "--gap": "4px", paddingBlock: 8 }}>
                    <Text
                        as={Link}
                        href={entityLink}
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
                        {!entity && " · New"}
                    </Text>
                </Column>
                <Text wrapAnywhere link={!!submission.submitter}>
                    {submission.submitter?.name || "Unknown"}
                </Text>
                {!hideModerator && (
                    <Text wrapAnywhere link={!!submission.moderator}>
                        {submission.moderator?.name || "Unassigned"}
                    </Text>
                )}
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
            </StyledSubmissionRow>
            <Collapse collapse={!isExpanded}>
                <StyledSubmissionDetailsLayout>
                    <SubmissionSummaryTable id={submission.id} />
                </StyledSubmissionDetailsLayout>
            </Collapse>
        </StyledSubmissionSurface>
    );
}
