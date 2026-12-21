import { useState } from "react";
import styled from "styled-components";
import Link from "next/link";
import { useRouter } from "next/router";

import { useQuery } from "@apollo/client/react";
import { faArrowLeft } from "@fortawesome/free-solid-svg-icons";

import { LoginGate } from "@/components/auth/LoginGate";
import { Column, Row } from "@/components/box/Flex";
import { Card } from "@/components/card/Card";
import { Icon } from "@/components/icon/Icon";
import { SEO } from "@/components/seo/SEO";
import { ReviewContentEditor } from "@/components/submission/ReviewContentEditor";
import { SubmissionImageReview } from "@/components/submission/SubmissionImageReview";
import { SubmissionModerationDetails } from "@/components/submission/SubmissionModerationDetails";
import { SubmissionModerationForm } from "@/components/submission/SubmissionModerationForm";
import { SubmissionStatusBadge } from "@/components/tag/SubmissionStatusBadge";
import { MultilineText } from "@/components/text/MultilineText";
import { Text } from "@/components/text/Text";
import { graphql } from "@/graphql/generated";
import useAuth from "@/hooks/useAuth";
import { buildReviewTree, keepAnimeIndependentProgress, type ReviewProgress } from "@/utils/reviewTree";

const submissionReviewQuery = graphql(`
    query SubmissionReview($id: Int!) {
        submission(id: $id) {
            id
            type
            changedFields
            status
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
            themes {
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
                submission {
                    id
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
            }
            entries {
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
                submission {
                    id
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
            }
            songStaffs {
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
                submission {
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
            }
            themeStaffs {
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
                submission {
                    id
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
            }
            artistMembers {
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
                submission {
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
            }
            series {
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
                submission {
                    id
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
            }
            studios {
                animeStudio {
                    id
                    studio {
                        ...StudioSummaryCardStudio
                        id
                        slug
                        name
                    }
                }
                submission {
                    id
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
            }
            images {
                image {
                    id
                    link
                }
                submission {
                    id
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
            }
            synonyms {
                synonym {
                    id
                    text
                    language
                }
                submission {
                    id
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
            }
            resources {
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
                submission {
                    id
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
    }
`);

const ReviewLayout = styled.div`
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 400px);
    align-items: start;
    gap: 24px;

    @media (max-width: 1120px) {
        grid-template-columns: minmax(0, 1fr);
    }
`;

const ModerationPanel = styled(Card)`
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
                <LoginGate />
            ) : isValidId ? (
                <SubmissionReview key={`${id}:${me.id}`} id={id} canModerate={permissions?.isModerator ?? false} />
            ) : (
                <Text role="alert">Submission not found.</Text>
            )}
        </>
    );
}

function SubmissionReview({ id, canModerate }: { id: number; canModerate: boolean }) {
    // Records saved during this review. Unlocks records that depend on them.
    const [progress, setProgress] = useState<ReviewProgress>({});
    const { data, loading, error, refetch } = useQuery(submissionReviewQuery, {
        variables: { id },
        fetchPolicy: "no-cache",
    });

    if (loading && !data) return <Text role="status">Loading submission…</Text>;
    if (error && !data) {
        return (
            <Text role="alert" color="text-warning">
                {error.message}
            </Text>
        );
    }
    if (!data?.submission) return <Text role="alert">Submission not found.</Text>;

    const submission = data.submission;
    const isArtist = submission.type === "ARTIST";
    const readOnly = !canModerate || submission.status !== "PENDING";
    const tree = buildReviewTree(submission, readOnly ? {} : progress);
    const title = isArtist
        ? submission.artistSubmission?.name.main || submission.artist?.name.main || "Unnamed artist"
        : submission.animeSubmission?.title.romaji || submission.anime?.title.romaji || "Untitled anime";

    async function fetchLatest() {
        return (await refetch()).data?.submission;
    }

    async function ensureEditable() {
        if (readOnly) throw new Error("This submission is read-only.");
        const latest = await fetchLatest();
        if (latest?.status !== "PENDING") throw new Error("Only pending submissions can be edited.");
    }

    async function handleModerationSaved() {
        const saved = await fetchLatest();

        if (saved && saved.status !== "PENDING") {
            setProgress({});
        } else if (!isArtist && saved?.anime && tree.publishedId !== undefined && saved.anime.id !== tree.publishedId) {
            // The submission now points to another anime: drop progress tied to the old one.
            setProgress((previous) => keepAnimeIndependentProgress(submission, previous));
        }

        return saved;
    }

    return (
        <Column style={{ "--gap": "24px" }}>
            <Text as={Link} href={canModerate ? "/submissions" : "/profile"} link>
                <Icon icon={faArrowLeft} /> {canModerate ? "All submissions" : "Back to profile"}
            </Text>
            <Row $wrap style={{ "--align-items": "center", "--justify-content": "space-between", "--gap": "16px" }}>
                <Column style={{ "--gap": "6px" }}>
                    <Text variant="h1">{title}</Text>
                    <Text color="text-muted">
                        {isArtist ? "Artist" : "Anime"} · {submission.anime || submission.artist ? "Edit" : "New"} ·
                        Submission #{submission.id} by {submission.submitter?.name || "Unknown"}
                    </Text>
                </Column>
                <SubmissionStatusBadge status={submission.status} />
            </Row>
            <ReviewLayout>
                <Column style={{ "--gap": "28px" }}>
                    <Card>
                        <Column style={{ "--gap": "12px" }}>
                            <Text variant="h2">Sources</Text>
                            <MultilineText>
                                {submission.sources || <Text color="text-muted">No sources provided.</Text>}
                            </MultilineText>
                        </Column>
                    </Card>
                    <ReviewContentEditor
                        extraStages={
                            submission.images.length
                                ? [
                                      {
                                          key: "images",
                                          label: "Images",
                                          count: submission.images.length,
                                          content: (
                                              <SubmissionImageReview
                                                  submission={submission}
                                                  progress={progress}
                                                  animeId={tree.publishedId}
                                                  readOnly={readOnly}
                                                  onPublished={refetch}
                                              />
                                          ),
                                      },
                                  ]
                                : []
                        }
                        key={`${submission.anime?.id ?? "new"}:${readOnly}`}
                        node={tree}
                        readOnly={readOnly}
                        progress={readOnly ? undefined : progress}
                        onBeforeSave={ensureEditable}
                        onSaved={async (key, id, values) => {
                            setProgress((previous) => ({ ...previous, [key]: { id, values } }));
                            await refetch();
                        }}
                    />
                </Column>
                <ModerationPanel>
                    {readOnly ? (
                        <SubmissionModerationDetails submission={submission} />
                    ) : (
                        <SubmissionModerationForm
                            submission={submission}
                            savedAnime={progress.anime}
                            onSaved={handleModerationSaved}
                        />
                    )}
                </ModerationPanel>
            </ReviewLayout>
        </Column>
    );
}
