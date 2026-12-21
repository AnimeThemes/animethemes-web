import { type SubmitEvent, useState } from "react";

import { useApolloClient, useMutation, useQuery } from "@apollo/client/react";

import { Column, Row } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { AnimeSummaryCard } from "@/components/card/AnimeSummaryCard";
import { ArtistSummaryCard } from "@/components/card/ArtistSummaryCard";
import { TextArea } from "@/components/form/TextArea";
import { Listbox, ListboxOption } from "@/components/listbox/Listbox";
import { EntitySearchModal } from "@/components/modal/EntitySearchModal";
import { submissionStatusLabels } from "@/components/tag/SubmissionStatusBadge";
import { Text } from "@/components/text/Text";
import { Busy } from "@/components/utils/Busy";
import { graphql } from "@/graphql/generated";
import type { ReviewAnimeSearchQuery, SubmissionStatus } from "@/graphql/generated/graphql";
import useAuth from "@/hooks/useAuth";
import type { ReviewProgress, ReviewSubmission } from "@/utils/reviewTree";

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

const saveArtistSubmissionReviewMutation = graphql(`
    mutation SaveArtistSubmissionReview($input: SaveArtistInput!) {
        saveArtist(input: $input) {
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

function errorMessage(error: unknown, fallback: string) {
    return error instanceof Error ? error.message : fallback;
}

interface SubmissionModerationFormProps {
    submission: ReviewSubmission;
    /** The anime saved during this review, offered as a one-click link target. */
    savedAnime?: ReviewProgress[string];
    /** Refetches the submission after saving and returns the latest version. */
    onSaved: () => Promise<ReviewSubmission | null | undefined>;
}

export function SubmissionModerationForm({ submission, savedAnime, onSaved }: SubmissionModerationFormProps) {
    const { me } = useAuth();
    const client = useApolloClient();
    const [saveReview] = useMutation(saveSubmissionReviewMutation);
    const [saveArtistReview] = useMutation(saveArtistSubmissionReviewMutation);
    const isArtist = submission.type === "ARTIST";
    const moderatorsResult = useQuery(reviewModeratorsQuery, { fetchPolicy: "no-cache" });
    const moderators = moderatorsResult.data?.users.nodes ?? [];

    const [moderatorId, setModeratorId] = useState(submission.moderator?.id ?? null);
    const [notes, setNotes] = useState(submission.moderatorNotes ?? "");
    const [status, setStatus] = useState(submission.status);
    const [selectedAnime, setSelectedAnime] = useState<AnimeReference>();
    const [searchingAnime, setSearchingAnime] = useState(false);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState<string>();
    const [error, setError] = useState<string>();

    const anime = selectedAnime ?? submission.anime;
    const moderatorChanged = moderatorId !== (submission.moderator?.id ?? null);
    const notesChanged = notes.trim() !== (submission.moderatorNotes ?? "");
    const statusChanged = status !== submission.status;
    const animeChanged = anime?.id !== submission.anime?.id;
    const changed = moderatorChanged || notesChanged || statusChanged || animeChanged;

    const savedAnimeSlug = typeof savedAnime?.values.slug === "string" ? savedAnime.values.slug : undefined;
    const canUseSavedAnime = !!savedAnime && !!savedAnimeSlug && savedAnime.id !== anime?.id;
    // Keep showing the current moderator even if they are no longer a moderator.
    const showFormerModerator =
        !!submission.moderator && !moderators.some((moderator) => moderator.id === submission.moderator?.id);

    async function searchAnime(search: string) {
        const { data } = await client.query({
            query: reviewAnimeSearchQuery,
            variables: { search },
            fetchPolicy: "no-cache",
        });
        return data?.search.anime.data ?? [];
    }

    async function selectSavedAnime() {
        if (!savedAnime || !savedAnimeSlug) return;

        setBusy(true);
        setError(undefined);
        try {
            const { data } = await client.query({
                query: reviewSavedAnimeQuery,
                variables: { slug: savedAnimeSlug },
                fetchPolicy: "no-cache",
            });
            if (data?.anime?.id !== savedAnime.id) throw new Error("Unable to find the saved anime.");
            setSelectedAnime(data.anime);
        } catch (error) {
            setError(errorMessage(error, "Unable to find the saved anime."));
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
            // Only send what changed, so concurrent edits by other moderators aren't overwritten.
            const review = {
                submissionId: submission.id,
                ...(moderatorChanged ? { moderatorId } : {}),
                ...(notesChanged ? { moderatorNotes: notes.trim() || null } : {}),
                ...(statusChanged ? { status } : {}),
            };

            if (isArtist) {
                await saveArtistReview({ variables: { input: review } });
            } else {
                await saveReview({ variables: { id: animeChanged ? anime?.id : undefined, input: review } });
            }

            const saved = await onSaved();
            if (saved) {
                setModeratorId(saved.moderator?.id ?? null);
                setNotes(saved.moderatorNotes ?? "");
                setStatus(saved.status);
                setSelectedAnime(undefined);
            }
            setMessage("Review saved.");
        } catch (error) {
            setError(errorMessage(error, "Unable to save the review."));
        } finally {
            setBusy(false);
        }
    }

    return (
        <Column as="form" onSubmit={(event) => void handleSubmit(event)} style={{ "--gap": "20px" }}>
            <Text variant="h2">Moderation</Text>

            {isArtist ? (
                <Column style={{ "--gap": "8px" }}>
                    <Text>Linked artist</Text>
                    {submission.artist ? (
                        <ArtistSummaryCard artist={submission.artist} />
                    ) : (
                        <Text color="text-muted">Unlinked</Text>
                    )}
                </Column>
            ) : (
                <Column style={{ "--gap": "8px" }}>
                    <Row style={{ "--align-items": "center", "--justify-content": "space-between", "--gap": "8px" }}>
                        <Text>Linked anime</Text>
                        <Text as="button" type="button" link disabled={busy} onClick={() => setSearchingAnime(true)}>
                            {anime ? "Change anime" : "Attach anime"}
                        </Text>
                    </Row>
                    {anime ? <AnimeSummaryCard anime={anime} /> : <Text color="text-muted">Unlinked</Text>}
                    {canUseSavedAnime && (
                        <Button type="button" disabled={busy} onClick={selectSavedAnime}>
                            Use saved anime
                        </Button>
                    )}
                    {animeChanged && (
                        <Text
                            as="button"
                            type="button"
                            link
                            disabled={busy}
                            onClick={() => setSelectedAnime(undefined)}
                        >
                            Reset anime
                        </Text>
                    )}
                </Column>
            )}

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
                    disabled={busy || moderatorsResult.loading}
                    onValueChange={(value) => setModeratorId(value === null ? null : Number(value))}
                >
                    <ListboxOption value={null}>Unassigned</ListboxOption>
                    {showFormerModerator && submission.moderator && (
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
                {moderatorsResult.error && (
                    <Text role="alert" color="text-warning">
                        {moderatorsResult.error.message}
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
                    {Object.entries(submissionStatusLabels).map(([value, label]) => (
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
