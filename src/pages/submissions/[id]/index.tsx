import { type SubmitEvent, useState } from "react";
import styled from "styled-components";
import Link from "next/link";
import { useRouter } from "next/router";

import { useQuery } from "@apollo/client/react";
import { faArrowLeft } from "@fortawesome/free-solid-svg-icons";

import { LoginGate } from "@/components/auth/LoginGate";
import { Column, Row } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { Card } from "@/components/card/Card";
import { SubmissionModerationDetails } from "@/components/description-list/SubmissionModerationDetails";
import { ReviewContentEditor } from "@/components/editor/ReviewContentEditor";
import { SubmissionImageEditor } from "@/components/editor/SubmissionImageEditor";
import { SubmissionModerationForm } from "@/components/form/SubmissionModerationForm";
import { TextArea } from "@/components/form/TextArea";
import { Icon } from "@/components/icon/Icon";
import { SEO } from "@/components/seo/SEO";
import { SubmissionStatusBadge } from "@/components/tag/SubmissionStatusBadge";
import { MultilineText } from "@/components/text/MultilineText";
import { Text } from "@/components/text/Text";
import { Toast } from "@/components/toast/Toast";
import { Busy } from "@/components/utils/Busy";
import { useToasts } from "@/context/toastContext";
import { graphql } from "@/graphql/generated";
import type { SubmissionStatus } from "@/graphql/generated/graphql";
import useAuth from "@/hooks/useAuth";
import { saveContent } from "@/lib/client/content";
import { getErrorMessage } from "@/utils/errorHandling";
import { buildSubmissionReview, type ReviewSubmission } from "@/utils/submissionReview";
import {
    getSubmissionEditorHref,
    getSubmissionEntity,
    getSubmissionTitle,
    SUBMISSION_TYPES,
} from "@/utils/submissionTypes";

const SUBMISSION_REVIEW_PAGE_QUERY = graphql(`
    query SubmissionReview($id: Int!) {
        submission(id: $id) {
            id
            type
            changedFields
            status
            rootChange {
                id
                status
                artistSubmission {
                    id
                    slug
                    name {
                        main
                        native
                    }
                    information
                }
                animeSubmission {
                    id
                    slug
                    year
                    season
                    format
                    synopsis
                    title {
                        romaji
                        english
                        native
                    }
                }
            }
            sources
            moderatorNotes
            submitter {
                id
                name
            }
            moderator {
                id
                name
            }
            anime {
                ...AnimeSummaryCardAnime
                id
                slug
                themes {
                    id
                    slug
                    song {
                        id
                    }
                }
                year
                season
                format
                synopsis
                title {
                    romaji
                    english
                    native
                }
            }
            artist {
                ...ArtistSummaryCardArtist
                id
                slug
                name {
                    main
                    native
                }
                information
            }
            songs {
                id
                status
                parentId
                song {
                    ...SongSummaryCardSong
                    id
                    title {
                        romaji
                        native
                    }
                }
                songSubmission {
                    id
                    title {
                        romaji
                        native
                    }
                }
            }
            artists {
                id
                status
                parentId
                artist {
                    ...ArtistSummaryCardArtist
                    id
                    slug
                    name {
                        main
                        native
                    }
                    information
                }
                artistSubmission {
                    id
                    slug
                    name {
                        main
                        native
                    }
                    information
                }
            }
            groups {
                id
                status
                parentId
                group {
                    id
                    name
                    slug
                }
                groupSubmission {
                    id
                    name
                    slug
                }
            }
            series {
                id
                status
                parentId
                series {
                    id
                    slug
                    title {
                        romaji
                    }
                }
                seriesSubmission {
                    id
                    slug
                    title {
                        romaji
                    }
                }
            }
            studios {
                id
                status
                parentId
                studio {
                    ...StudioSummaryCardStudio
                    id
                    slug
                    name
                }
                studioSubmission {
                    id
                    slug
                    name
                }
            }
            themes {
                id
                theme {
                    id
                    slug
                    type
                    sequence
                    song {
                        ...SongSummaryCardSong
                        id
                        title {
                            romaji
                            native
                        }
                    }
                    group {
                        id
                        name
                        slug
                    }
                }
                status
                parentId
                songChange {
                    id
                    song {
                        ...SongSummaryCardSong
                        id
                        title {
                            romaji
                            native
                        }
                    }
                }
                groupChange {
                    id
                    group {
                        id
                        name
                        slug
                    }
                }
                themeSubmission {
                    id
                    slug
                    type
                    sequence
                }
                song {
                    ...SongSummaryCardSong
                    id
                    title {
                        romaji
                        native
                    }
                }
                songSubmission {
                    id
                    title {
                        romaji
                        native
                    }
                }
                group {
                    id
                    name
                    slug
                }
                groupSubmission {
                    id
                    name
                    slug
                }
            }
            entries {
                id
                theme {
                    id
                    slug
                }
                entry {
                    id
                    version
                    episodes
                    notes
                    nsfw
                    spoiler
                }
                status
                parentId
                themeSubmission {
                    id
                    slug
                }
                entrySubmission {
                    id
                    version
                    episodes
                    notes
                    nsfw
                    spoiler
                }
            }
            songStaffs {
                id
                songStaff {
                    id
                    role
                    alias
                    as
                    memberAlias
                    memberAs
                    relevance
                    song {
                        ...SongSummaryCardSong
                        id
                        title {
                            romaji
                            native
                        }
                    }
                    artist {
                        ...ArtistSummaryCardArtist
                        id
                        slug
                        name {
                            main
                            native
                        }
                        information
                    }
                    member {
                        ...ArtistSummaryCardArtist
                        id
                        slug
                        name {
                            main
                            native
                        }
                        information
                    }
                }
                status
                parentId
                songChange {
                    id
                    song {
                        ...SongSummaryCardSong
                        id
                        title {
                            romaji
                            native
                        }
                    }
                }
                artistChange {
                    id
                    artist {
                        ...ArtistSummaryCardArtist
                        id
                        slug
                        name {
                            main
                            native
                        }
                        information
                    }
                }
                memberChange {
                    id
                    artist {
                        ...ArtistSummaryCardArtist
                        id
                        slug
                        name {
                            main
                            native
                        }
                        information
                    }
                }
                role
                alias
                as
                memberAlias
                memberAs
                relevance
                song {
                    ...SongSummaryCardSong
                    id
                    title {
                        romaji
                        native
                    }
                }
                songSubmission {
                    id
                    title {
                        romaji
                        native
                    }
                }
                artist {
                    ...ArtistSummaryCardArtist
                    id
                    slug
                    name {
                        main
                        native
                    }
                    information
                }
                artistSubmission {
                    id
                    slug
                    name {
                        main
                        native
                    }
                    information
                }
                member {
                    ...ArtistSummaryCardArtist
                    id
                    slug
                    name {
                        main
                        native
                    }
                    information
                }
                memberSubmission {
                    id
                    slug
                    name {
                        main
                        native
                    }
                    information
                }
            }
            themeStaffs {
                id
                theme {
                    id
                    slug
                }
                themeStaff {
                    id
                    role
                    alias
                    relevance
                    artist {
                        ...ArtistSummaryCardArtist
                        id
                        slug
                        name {
                            main
                            native
                        }
                        information
                    }
                }
                status
                parentId
                artistChange {
                    id
                    artist {
                        ...ArtistSummaryCardArtist
                        id
                        slug
                        name {
                            main
                            native
                        }
                        information
                    }
                }
                role
                alias
                relevance
                themeSubmission {
                    id
                    slug
                }
                artist {
                    ...ArtistSummaryCardArtist
                    id
                    slug
                    name {
                        main
                        native
                    }
                    information
                }
                artistSubmission {
                    id
                    slug
                    name {
                        main
                        native
                    }
                    information
                }
            }
            artistMembers {
                id
                artistMember {
                    id
                    alias
                    as
                    notes
                    relevance
                    artist {
                        ...ArtistSummaryCardArtist
                        id
                        slug
                        name {
                            main
                            native
                        }
                        information
                    }
                    member {
                        ...ArtistSummaryCardArtist
                        id
                        slug
                        name {
                            main
                            native
                        }
                        information
                    }
                }
                status
                parentId
                artistChange {
                    id
                    artist {
                        ...ArtistSummaryCardArtist
                        id
                        slug
                        name {
                            main
                            native
                        }
                        information
                    }
                }
                memberChange {
                    id
                    artist {
                        ...ArtistSummaryCardArtist
                        id
                        slug
                        name {
                            main
                            native
                        }
                        information
                    }
                }
                alias
                as
                notes
                relevance
                artist {
                    ...ArtistSummaryCardArtist
                    id
                    slug
                    name {
                        main
                        native
                    }
                    information
                }
                artistSubmission {
                    id
                    slug
                    name {
                        main
                        native
                    }
                    information
                }
                member {
                    ...ArtistSummaryCardArtist
                    id
                    slug
                    name {
                        main
                        native
                    }
                    information
                }
                memberSubmission {
                    id
                    slug
                    name {
                        main
                        native
                    }
                    information
                }
            }
            animeSeries {
                id
                animeSeries {
                    id
                    series {
                        id
                        slug
                        title {
                            romaji
                        }
                    }
                }
                status
                parentId
                seriesChange {
                    id
                    series {
                        id
                        slug
                        title {
                            romaji
                        }
                    }
                }
                series {
                    id
                    slug
                    title {
                        romaji
                    }
                }
                seriesSubmission {
                    id
                    slug
                    title {
                        romaji
                    }
                }
            }
            animeStudios {
                id
                animeStudio {
                    id
                    studio {
                        ...StudioSummaryCardStudio
                        id
                        slug
                        name
                    }
                }
                status
                parentId
                studioChange {
                    id
                    studio {
                        ...StudioSummaryCardStudio
                        id
                        slug
                        name
                    }
                }
                studio {
                    ...StudioSummaryCardStudio
                    id
                    slug
                    name
                }
                studioSubmission {
                    id
                    slug
                    name
                }
            }
            images {
                id
                image {
                    id
                    link
                }
                status
                parentId
                artistChange {
                    id
                    artist {
                        id
                        name {
                            main
                        }
                    }
                }
                studioChange {
                    id
                    studio {
                        id
                        name
                    }
                }
                imageSubmission {
                    id
                    link
                }
                artist {
                    id
                    name {
                        main
                    }
                }
                artistSubmission {
                    id
                    name {
                        main
                    }
                }
                studio {
                    id
                    name
                }
                studioSubmission {
                    id
                    name
                }
            }
            synonyms {
                id
                synonym {
                    id
                    text
                    language
                }
                status
                parentId
                synonymSubmission {
                    id
                    text
                    language
                }
                artist {
                    id
                    name {
                        main
                    }
                }
                artistSubmission {
                    id
                    name {
                        main
                    }
                }
            }
            resources {
                id
                resource {
                    id
                    link
                    site
                    externalId
                    as
                }
                entry {
                    id
                    version
                    theme {
                        id
                        slug
                    }
                }
                status
                parentId
                resourceSubmission {
                    id
                    link
                    site
                    externalId
                    as
                }
                entrySubmission {
                    id
                    version
                }
                artist {
                    id
                    name {
                        main
                    }
                }
                artistSubmission {
                    id
                    name {
                        main
                    }
                }
                song {
                    id
                    title {
                        romaji
                        native
                    }
                }
                songSubmission {
                    id
                    title {
                        romaji
                        native
                    }
                }
                studio {
                    id
                    name
                }
                studioSubmission {
                    id
                    name
                }
            }
        }
    }
`);

const StyledReviewLayout = styled.div`
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 400px);
    align-items: start;
    gap: 24px;

    @media (max-width: 1120px) {
        grid-template-columns: minmax(0, 1fr);
    }
`;

const StyledModerationPanel = styled(Card)`
    position: sticky;
    top: 24px;

    @media (max-width: 1120px) {
        position: static;
        grid-row: 1;
    }
`;

export async function getServerSideProps() {
    return { props: { contentMaxWidth: 1680 } };
}

export default function SubmissionReviewPage() {
    const router = useRouter();
    const { me, permissions, isLoading } = useAuth();
    const id = typeof router.query.id === "string" ? Number(router.query.id) : NaN;
    const isValidId = Number.isSafeInteger(id) && id > 0;

    return (
        <>
            <SEO title="Review submission" />
            {!router.isReady || isLoading ? (
                <Text role="status">Loading…</Text>
            ) : !me ? (
                <Card>
                    <LoginGate />
                </Card>
            ) : isValidId ? (
                <SubmissionReview
                    key={`${id}:${me.id}`}
                    id={id}
                    userId={me.id}
                    canModerate={permissions?.isModerator ?? false}
                />
            ) : (
                <Text role="alert">Submission not found.</Text>
            )}
        </>
    );
}

interface SubmissionReviewProps {
    id: number;
    userId: number;
    canModerate: boolean;
}

function isReviewable(status: SubmissionStatus) {
    return status === "LOCKED";
}

function SubmissionReview({ id, userId, canModerate }: SubmissionReviewProps) {
    const { data, loading, error, refetch } = useQuery(SUBMISSION_REVIEW_PAGE_QUERY, {
        variables: { id },
        fetchPolicy: "no-cache",
    });

    if (loading && !data) {
        return <Text role="status">Loading submission…</Text>;
    }

    if (error && !data) {
        return (
            <Text role="alert" color="text-warning">
                {error.message}
            </Text>
        );
    }

    if (!data?.submission) {
        return <Text role="alert">Submission not found.</Text>;
    }

    const submission = data.submission;
    const definition = SUBMISSION_TYPES[submission.type];
    const isAnime = submission.type === "ANIME";
    const canReview = canModerate && isReviewable(submission.status);
    const canEdit = !canModerate && submission.submitter?.id === userId && submission.status === "PENDING";
    const readOnly = !canReview && !canEdit;
    const draftSubmissionId = canEdit ? submission.id : undefined;
    const plan = buildSubmissionReview(submission);
    const appendHref = getSubmissionEditorHref(submission);

    async function fetchLatest() {
        return (await refetch()).data?.submission;
    }

    async function ensureEditable() {
        if (readOnly) {
            throw new Error("This submission is read-only.");
        }

        const latest = await fetchLatest();

        if (!latest || (canEdit ? latest.status !== "PENDING" : !isReviewable(latest.status))) {
            throw new Error("This submission can no longer be edited.");
        }
    }

    return (
        <Column style={{ "--gap": "24px" }}>
            <Text as={Link} href={canModerate ? "/submissions" : "/profile"} link>
                <Icon icon={faArrowLeft} /> {canModerate ? "All submissions" : "Back to profile"}
            </Text>
            <Row $wrap style={{ "--align-items": "center", "--justify-content": "space-between", "--gap": "16px" }}>
                <Column style={{ "--gap": "6px" }}>
                    <Text variant="h1">{getSubmissionTitle(submission)}</Text>
                    <Text color="text-muted">
                        {definition.label} · {getSubmissionEntity(submission) ? "Edit" : "New"} · Submission #
                        {submission.id} by {submission.submitter?.name || "Unknown"}
                    </Text>
                </Column>
                <SubmissionStatusBadge status={submission.status} />
            </Row>
            <StyledReviewLayout>
                <Column style={{ "--gap": "28px" }}>
                    <Card>
                        {canEdit ? (
                            <SubmissionSourcesForm
                                submission={submission}
                                appendHref={appendHref}
                                onBeforeSave={ensureEditable}
                                onSaved={refetch}
                            />
                        ) : (
                            <Column style={{ "--gap": "12px" }}>
                                <Text variant="h2">Sources</Text>
                                <MultilineText>
                                    {submission.sources || <Text color="text-muted">No sources provided.</Text>}
                                </MultilineText>
                            </Column>
                        )}
                    </Card>
                    <ReviewContentEditor
                        key={`${submission.anime?.id ?? "new"}:${readOnly}:${canEdit}`}
                        plan={plan}
                        readOnly={readOnly}
                        submissionId={draftSubmissionId}
                        onBeforeSave={ensureEditable}
                        onSaved={refetch}
                        onDeleted={refetch}
                        extraSections={
                            plan.images.length
                                ? [
                                      {
                                          key: "images",
                                          label: "Images",
                                          count: plan.images.length,
                                          content: (
                                              <SubmissionImageEditor
                                                  images={plan.images}
                                                  animeId={isAnime ? plan.root.publishedId : undefined}
                                                  readOnly={!canReview}
                                                  canRemove={canEdit}
                                                  onPublished={refetch}
                                              />
                                          ),
                                      },
                                  ]
                                : []
                        }
                    />
                </Column>
                <StyledModerationPanel>
                    {canReview || (canModerate && submission.status === "PENDING") ? (
                        <SubmissionModerationForm submission={submission} onSaved={fetchLatest} />
                    ) : (
                        <SubmissionModerationDetails submission={submission} canModerate={canModerate} />
                    )}
                </StyledModerationPanel>
            </StyledReviewLayout>
        </Column>
    );
}

interface SubmissionSourcesFormProps {
    submission: ReviewSubmission;
    appendHref?: string | null;
    onBeforeSave: () => Promise<void>;
    onSaved: () => Promise<unknown>;
}

function SubmissionSourcesForm({ submission, appendHref, onBeforeSave, onSaved }: SubmissionSourcesFormProps) {
    const [sources, setSources] = useState(submission.sources);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string>();
    const { dispatchToast } = useToasts();
    const changed = sources.trim() !== submission.sources.trim();

    async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        if (busy || !changed) return;

        setBusy(true);
        setError(undefined);
        try {
            if (!sources.trim()) throw new Error("Enter the sources supporting your submission.");

            await onBeforeSave();
            await saveContent(SUBMISSION_TYPES[submission.type].saveOperation, undefined, {
                submissionId: submission.id,
                submissionSources: sources.trim(),
            });
            await onSaved();
            dispatchToast(`submission-sources-${submission.id}`, <Toast>Sources saved.</Toast>);
        } catch (error) {
            setError(getErrorMessage(error, "Unable to save the sources."));
        } finally {
            setBusy(false);
        }
    }

    return (
        <Column as="form" onSubmit={(event) => void handleSubmit(event)} style={{ "--gap": "12px" }}>
            <Row $wrap style={{ "--align-items": "center", "--justify-content": "space-between", "--gap": "8px" }}>
                <Text as="label" variant="h2" htmlFor="submission-sources">
                    Sources
                </Text>
                {appendHref && (
                    <Text as={Link} href={appendHref} link>
                        Add changes
                    </Text>
                )}
            </Row>
            <TextArea
                id="submission-sources"
                value={sources}
                onChange={(event) => setSources(event.target.value)}
                rows={4}
                required
                disabled={busy}
            />
            <Row $wrap style={{ "--align-items": "center", "--justify-content": "flex-end", "--gap": "12px" }}>
                {error && (
                    <Text role="alert" color="text-warning">
                        {error}
                    </Text>
                )}
                <Button type="submit" variant="primary" disabled={busy || !changed}>
                    <Busy isBusy={busy}>Save sources</Busy>
                </Button>
            </Row>
        </Column>
    );
}
