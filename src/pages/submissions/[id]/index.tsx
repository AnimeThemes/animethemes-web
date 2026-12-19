import { type SubmitEvent, useState } from "react";
import styled from "styled-components";
import Link from "next/link";
import { useRouter } from "next/router";

import { useApolloClient, useMutation, useQuery } from "@apollo/client/react";
import { faArrowLeft } from "@fortawesome/free-solid-svg-icons";
import useLocalStorageState from "use-local-storage-state";

import { LoginGate } from "@/components/auth/LoginGate";
import { Column, Row } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { AnimeSummaryCard } from "@/components/card/AnimeSummaryCard";
import { Card } from "@/components/card/Card";
import { TextArea } from "@/components/form/TextArea";
import { Icon } from "@/components/icon/Icon";
import { Listbox, ListboxOption } from "@/components/listbox/Listbox";
import { EntitySearchModal } from "@/components/modal/EntitySearchModal";
import { SEO } from "@/components/seo/SEO";
import { SubmissionStatusBadge, submissionStatuses } from "@/components/submission/Moderation";
import { ReviewContentEditor } from "@/components/submission/ReviewContentEditor";
import { buildReviewTree, type ReviewProgress, type ReviewSubmission } from "@/components/submission/reviewEditorData";
import { Text } from "@/components/text/Text";
import { Busy } from "@/components/utils/Busy";
import { graphql } from "@/graphql/generated";
import type { ReviewAnimeSearchQuery, SubmissionStatus } from "@/graphql/generated/graphql";
import useAuth from "@/hooks/useAuth";

const submissionReviewQuery = graphql(`
    query AnimeSubmissionReview($id: Int!) {
        animeSubmission(id: $id) {
            id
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
            submission {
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
                        id
                        title {
                            romaji
                            native
                        }
                    }
                    artist {
                        id
                        slug
                        name {
                            main
                            native
                        }
                        information
                    }
                    member {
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
                series {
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
                studio {
                    id
                    studio {
                        id
                        slug
                        name
                    }
                }
                submission {
                    id
                    studio {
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

const reviewModeratorsQuery = graphql(`
    query ReviewModerators {
        users(filter: { isModerator: true }, pagination: { first: 100 }) {
            nodes {
                id
                name
            }
        }
    }
`);

const saveSubmissionReviewMutation = graphql(`
    mutation SaveSubmissionReview($id: Int, $input: SaveAnimeInput!) {
        saveAnime(id: $id, input: $input) {
            id
        }
    }
`);

const reviewAnimeSearchQuery = graphql(`
    query ReviewAnimeSearch($search: String!) {
        search(search: $search) {
            anime {
                data {
                    ...AnimeSummaryCardAnime
                    id
                    slug
                    title {
                        romaji
                    }
                }
            }
        }
    }
`);

const reviewSavedAnimeQuery = graphql(`
    query ReviewSavedAnime($slug: String!) {
        anime(slug: $slug) {
            ...AnimeSummaryCardAnime
            id
            slug
            title {
                romaji
            }
        }
    }
`);

type AnimeReference = ReviewAnimeSearchQuery["search"]["anime"]["data"][number];

const ReviewLayout = styled.div`
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 330px);
    align-items: start;
    gap: 24px;

    @media (max-width: 900px) {
        grid-template-columns: minmax(0, 1fr);
    }
`;

const ReviewerPanel = styled(Card)`
    position: sticky;
    top: 24px;

    @media (max-width: 900px) {
        position: static;
        grid-row: 1;
    }
`;

const SourceText = styled.div`
    white-space: pre-wrap;
    overflow-wrap: anywhere;
    line-height: 1.6;
`;

export async function getServerSideProps() {
    return { props: { contentMaxWidth: 1440 } };
}

export default function SubmissionReviewPage() {
    const router = useRouter();
    const { me, permissions, isLoading } = useAuth();
    const id = typeof router.query.id === "string" ? Number(router.query.id) : NaN;

    return (
        <>
            <SEO title="Review anime submission" />
            {!router.isReady || isLoading ? (
                <Text role="status">Loading…</Text>
            ) : !me ? (
                <LoginGate />
            ) : Number.isSafeInteger(id) && id > 0 ? (
                <SubmissionReview key={`${id}:${me.id}`} id={id} canModerate={permissions?.isModerator ?? false} />
            ) : (
                <Text role="alert">Submission not found.</Text>
            )}
        </>
    );
}

function SubmissionReview({ id, canModerate }: { id: number; canModerate: boolean }) {
    const [progress, setProgress] = useLocalStorageState<ReviewProgress>(`submission-review:${id}`, {
        defaultValue: {},
    });
    const { data, loading, error, refetch } = useQuery(submissionReviewQuery, {
        variables: { id },
        fetchPolicy: "no-cache",
    });

    if (loading && !data) return <Text role="status">Loading submission…</Text>;
    if (error && !data)
        return (
            <Text role="alert" color="text-warning">
                {error.message}
            </Text>
        );
    if (!data?.animeSubmission) return <Text role="alert">Submission not found.</Text>;

    const submission = data.animeSubmission;
    const readOnly = !canModerate || submission.status !== "PENDING";
    const tree = buildReviewTree(submission, canModerate ? progress : {});
    const title = submission.submission?.title.romaji || submission.anime?.title.romaji || "Untitled anime";

    return (
        <Column style={{ "--gap": "24px" }}>
            <Text as={Link} href={canModerate ? "/submissions" : "/profile"} link>
                <Icon icon={faArrowLeft} /> {canModerate ? "All submissions" : "Back to profile"}
            </Text>
            <Row $wrap style={{ "--align-items": "center", "--justify-content": "space-between", "--gap": "16px" }}>
                <Column style={{ "--gap": "6px" }}>
                    <Text variant="h1">{title}</Text>
                    <Text color="text-muted">
                        {submission.anime ? "Edit" : "New"} · Submission #{submission.id} by {submission.submitter?.name || "Unknown"}
                    </Text>
                </Column>
                <SubmissionStatusBadge status={submission.status} />
            </Row>
            <ReviewLayout>
                <Column style={{ "--gap": "28px" }}>
                    <Card>
                        <Column style={{ "--gap": "12px" }}>
                            <Text variant="h2">Sources</Text>
                            <SourceText>
                                {submission.sources || <Text color="text-muted">No sources provided.</Text>}
                            </SourceText>
                        </Column>
                    </Card>
                    <ReviewContentEditor
                        key={submission.anime?.id}
                        node={tree}
                        readOnly={readOnly}
                        onBeforeSave={async () => {
                            if (readOnly) throw new Error("This submission is read-only.");
                            const latest = (await refetch()).data?.animeSubmission;
                            if (latest?.status !== "PENDING")
                                throw new Error("Only pending submissions can be edited.");
                        }}
                        onSaved={async (key, id, values) => {
                            setProgress((previous) => ({ ...previous, [key]: { id, values } }));
                            await refetch();
                        }}
                    />
                </Column>
                <ReviewerPanel>
                    {readOnly ? (
                        <ReviewDetails submission={submission} />
                    ) : (
                        <ReviewForm
                            submission={submission}
                            savedAnime={progress.anime}
                            onSaved={async () => {
                                const saved = (await refetch()).data?.animeSubmission;
                                if (
                                    saved?.anime &&
                                    tree.publishedId !== undefined &&
                                    saved.anime.id !== tree.publishedId
                                ) {
                                    const independentKeys = new Set([
                                        ...submission.songStaffs.map(({ submission }) => `songStaff:${submission.id}`),
                                        ...submission.synonyms
                                            .filter(
                                                ({ submission }) => submission.artist || submission.artistSubmission,
                                            )
                                            .map(({ submission }) => `synonym:${submission.id}`),
                                        ...submission.resources
                                            .filter(
                                                ({ submission }) =>
                                                    submission.artist ||
                                                    submission.artistSubmission ||
                                                    submission.studio ||
                                                    submission.studioSubmission ||
                                                    submission.song ||
                                                    submission.songSubmission,
                                            )
                                            .map(({ submission }) => `resource:${submission.id}`),
                                    ]);
                                    setProgress((previous) =>
                                        Object.fromEntries(
                                            Object.entries(previous).filter(
                                                ([key]) => key.startsWith("draft:") || independentKeys.has(key),
                                            ),
                                        ),
                                    );
                                }
                                return saved;
                            }}
                        />
                    )}
                </ReviewerPanel>
            </ReviewLayout>
        </Column>
    );
}

function ReviewDetails({ submission }: { submission: ReviewSubmission }) {
    return (
        <Column style={{ "--gap": "20px" }}>
            <Text variant="h2">Moderation</Text>
            <Column style={{ "--gap": "6px" }}>
                <Text color="text-muted" variant="small">
                    Linked anime
                </Text>
                {submission.anime ? <AnimeSummaryCard anime={submission.anime} /> : <Text>Unlinked</Text>}
            </Column>
            <Column style={{ "--gap": "6px" }}>
                <Text color="text-muted" variant="small">
                    Assigned moderator
                </Text>
                <Text>{submission.moderator?.name || "Unassigned"}</Text>
            </Column>
            <Column style={{ "--gap": "6px" }}>
                <Text color="text-muted" variant="small">
                    Status
                </Text>
                <SubmissionStatusBadge status={submission.status} />
            </Column>
            <Column style={{ "--gap": "6px" }}>
                <Text color="text-muted" variant="small">
                    Moderator notes
                </Text>
                <SourceText>
                    {submission.moderatorNotes || <Text color="text-muted">No moderator notes.</Text>}
                </SourceText>
            </Column>
            <Text variant="small" color="text-muted">
                {submission.status === "PENDING"
                    ? "This submission is read-only for you."
                    : "This submission is closed and can only be viewed."}
            </Text>
        </Column>
    );
}

function ReviewForm({
    submission,
    savedAnime,
    onSaved,
}: {
    submission: ReviewSubmission;
    savedAnime?: ReviewProgress[string];
    onSaved: () => Promise<ReviewSubmission | null | undefined>;
}) {
    const { me } = useAuth();
    const client = useApolloClient();
    const {
        data: moderatorsData,
        loading: moderatorsLoading,
        error: moderatorsError,
    } = useQuery(reviewModeratorsQuery, { fetchPolicy: "no-cache" });
    const moderators = moderatorsData?.users.nodes ?? [];
    const [moderatorId, setModeratorId] = useState(submission.moderator?.id ?? null);
    const [notes, setNotes] = useState(submission.moderatorNotes ?? "");
    const [status, setStatus] = useState(submission.status);
    const [selectedAnime, setSelectedAnime] = useState<AnimeReference>();
    const [searchingAnime, setSearchingAnime] = useState(false);
    const [saveReview] = useMutation(saveSubmissionReviewMutation);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState<string>();
    const [error, setError] = useState<string>();
    const moderatorChanged = moderatorId !== (submission.moderator?.id ?? null);
    const notesChanged = notes.trim() !== (submission.moderatorNotes ?? "");
    const statusChanged = status !== submission.status;
    const anime = selectedAnime ?? submission.anime;
    const animeChanged = anime?.id !== submission.anime?.id;
    const changed = moderatorChanged || notesChanged || statusChanged || animeChanged;

    async function searchAnime(search: string) {
        const { data } = await client.query({
            query: reviewAnimeSearchQuery,
            variables: { search },
            fetchPolicy: "no-cache",
        });
        return data?.search.anime.data ?? [];
    }

    async function selectSavedAnime() {
        const slug = savedAnime?.values.slug;
        if (!savedAnime || typeof slug !== "string") return;

        setBusy(true);
        setError(undefined);
        try {
            const { data } = await client.query({
                query: reviewSavedAnimeQuery,
                variables: { slug },
                fetchPolicy: "no-cache",
            });
            if (data?.anime?.id !== savedAnime.id) throw new Error("Unable to find the saved anime.");
            setSelectedAnime(data.anime);
        } catch (error) {
            setError(error instanceof Error ? error.message : "Unable to find the saved anime.");
        } finally {
            setBusy(false);
        }
    }

    async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        if (busy || !changed) return;

        setBusy(true);
        setMessage(undefined);
        setError(undefined);
        try {
            await saveReview({
                variables: {
                    id: animeChanged ? anime?.id : undefined,
                    input: {
                        submissionId: submission.id,
                        ...(moderatorChanged ? { moderatorId } : {}),
                        ...(notesChanged ? { moderatorNotes: notes.trim() || null } : {}),
                        ...(statusChanged ? { status } : {}),
                    },
                },
            });
            const saved = await onSaved();
            if (saved) {
                setModeratorId(saved.moderator?.id ?? null);
                setNotes(saved.moderatorNotes ?? "");
                setStatus(saved.status);
                setSelectedAnime(undefined);
            }
            setMessage("Review saved.");
        } catch (error) {
            setError(error instanceof Error ? error.message : "Unable to save the review.");
        } finally {
            setBusy(false);
        }
    }

    return (
        <Column as="form" onSubmit={(event) => void handleSubmit(event)} style={{ "--gap": "20px" }}>
            <Text variant="h2">Moderation</Text>
            <Column style={{ "--gap": "8px" }}>
                <Row style={{ "--align-items": "center", "--justify-content": "space-between", "--gap": "8px" }}>
                    <Text>Linked anime</Text>
                    <Text as="button" type="button" link disabled={busy} onClick={() => setSearchingAnime(true)}>
                        {anime ? "Change anime" : "Attach anime"}
                    </Text>
                </Row>
                {anime ? <AnimeSummaryCard anime={anime} /> : <Text color="text-muted">Unlinked</Text>}
                {savedAnime && savedAnime.id !== anime?.id && typeof savedAnime.values.slug === "string" && (
                    <Button type="button" disabled={busy} onClick={selectSavedAnime}>
                        Use saved anime
                    </Button>
                )}
                {animeChanged && (
                    <Text as="button" type="button" link disabled={busy} onClick={() => setSelectedAnime(undefined)}>
                        Reset anime
                    </Text>
                )}
            </Column>
            <Column style={{ "--gap": "8px" }}>
                <Row style={{ "--align-items": "center", "--justify-content": "space-between", "--gap": "8px" }}>
                    <Text>Assigned moderator</Text>
                    {me && moderatorId !== me.id && (
                        <Text as="button" type="button" link disabled={busy} onClick={() => setModeratorId(me.id)}>
                            Assign to me
                        </Text>
                    )}
                </Row>
                <Listbox
                    aria-label="Assigned moderator"
                    nullable
                    value={moderatorId?.toString() ?? null}
                    disabled={busy || moderatorsLoading}
                    onValueChange={(value) => setModeratorId(value === null ? null : Number(value))}
                >
                    <ListboxOption value={null}>Unassigned</ListboxOption>
                    {submission.moderator &&
                        !moderators.some((moderator) => moderator.id === submission.moderator?.id) && (
                            <ListboxOption value={String(submission.moderator.id)} disabled>
                                {submission.moderator.name}
                            </ListboxOption>
                        )}
                    {moderators.map((moderator) => (
                        <ListboxOption key={moderator.id} value={String(moderator.id)}>
                            {moderator.name}
                        </ListboxOption>
                    ))}
                </Listbox>
                {moderatorsError && (
                    <Text role="alert" color="text-warning">
                        {moderatorsError.message}
                    </Text>
                )}
            </Column>
            <Column style={{ "--gap": "8px" }}>
                <Text>Status</Text>
                <Listbox
                    aria-label="Submission status"
                    value={status}
                    disabled={busy}
                    onValueChange={(value) => setStatus(value as SubmissionStatus)}
                >
                    {Object.entries(submissionStatuses).map(([value, label]) => (
                        <ListboxOption key={value} value={value}>
                            {label}
                        </ListboxOption>
                    ))}
                </Listbox>
            </Column>
            <Column style={{ "--gap": "8px" }}>
                <Text as="label" htmlFor="moderator-notes">
                    Moderator notes
                </Text>
                <TextArea
                    id="moderator-notes"
                    value={notes}
                    disabled={busy}
                    rows={6}
                    onChange={(event) => setNotes(event.target.value)}
                />
            </Column>
            <Button type="submit" variant="primary" disabled={busy || !changed}>
                <Busy isBusy={busy}>Save review</Busy>
            </Button>
            {message && (
                <Text role="status" color="text-primary">
                    {message}
                </Text>
            )}
            {error && (
                <Text role="alert" color="text-warning">
                    {error}
                </Text>
            )}
            {searchingAnime && (
                <EntitySearchModal
                    title="Search anime"
                    search={searchAnime}
                    getKey={(item) => item.id}
                    getLabel={(item) => item.title.romaji}
                    renderResult={(item) => <AnimeSummaryCard anime={item} />}
                    onSelect={(item) => {
                        setSelectedAnime(item);
                        setSearchingAnime(false);
                    }}
                    onClose={() => setSearchingAnime(false)}
                />
            )}
        </Column>
    );
}
