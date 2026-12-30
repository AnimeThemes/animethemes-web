import { type ComponentType, type SubmitEvent, useState } from "react";

import { Column, Row } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { AnimeSummaryCard } from "@/components/card/AnimeSummaryCard";
import { SubmissionModerationDetails } from "@/components/description-list/SubmissionModerationDetails";
import { EntitySearchModal } from "@/components/dialog/EntitySearchModal";
import { TextArea } from "@/components/form/TextArea";
import { Listbox, ListboxOption } from "@/components/listbox/Listbox";
import { SubmissionEntityCard } from "@/components/submission/SubmissionEntityCard";
import { submissionStatusLabels } from "@/components/tag/SubmissionStatusBadge";
import { Text } from "@/components/text/Text";
import { Toast } from "@/components/toast/Toast";
import { Busy } from "@/components/utils/Busy";
import { useToasts } from "@/context/toastContext";
import { client } from "@/graphql/client";
import { graphql } from "@/graphql/generated";
import type { SubmissionStatus, SubmissionType } from "@/graphql/generated/graphql";
import useAuth from "@/hooks/useAuth";
import useModerators from "@/hooks/useModerators";
import { searchAnime } from "@/lib/client/search";
import { getErrorMessage } from "@/utils/errorHandling";
import type { ReviewSubmission } from "@/utils/submissionReview";
import { SUBMISSION_TYPES } from "@/utils/submissionTypes";

const SAVE_ANIME_SUBMISSION_REVIEW_MUTATION = graphql(`
    mutation SaveSubmissionReview($id: Int, $input: SaveAnimeInput!) {
        saveAnime(id: $id, input: $input) {
            id
        }
    }
`);

const SAVE_ARTIST_SUBMISSION_REVIEW_MUTATION = graphql(`
    mutation SaveArtistSubmissionReview($input: SaveArtistInput!) {
        saveArtist(input: $input) {
            id
        }
    }
`);

type AnimeReference = Awaited<ReturnType<typeof searchAnime>>[number];

interface SubmissionReviewInput {
    submissionId: number;
    moderatorId?: number | null;
    moderatorNotes?: string | null;
    status?: SubmissionStatus;
}

const SAVE_REVIEW: Record<SubmissionType, (input: SubmissionReviewInput, linkedId?: number) => Promise<unknown>> = {
    ANIME: (input, linkedId) =>
        client.mutate({ mutation: SAVE_ANIME_SUBMISSION_REVIEW_MUTATION, variables: { id: linkedId, input } }),
    ARTIST: (input) => client.mutate({ mutation: SAVE_ARTIST_SUBMISSION_REVIEW_MUTATION, variables: { input } }),
};

interface LinkFieldProps {
    submission: ReviewSubmission;
    disabled: boolean;
    onChange: (linkedId?: number) => void;
}

function EntityLinkField({ submission }: LinkFieldProps) {
    return (
        <Column style={{ "--gap": "8px" }}>
            <Text>Linked {SUBMISSION_TYPES[submission.type].label.toLowerCase()}</Text>
            <SubmissionEntityCard submission={submission} />
        </Column>
    );
}

function AnimeLinkField({ submission, disabled, onChange }: LinkFieldProps) {
    const [selectedAnime, setSelectedAnime] = useState<AnimeReference>();
    const [searchingAnime, setSearchingAnime] = useState(false);

    if (submission.anime) {
        return <EntityLinkField submission={submission} disabled={disabled} onChange={onChange} />;
    }

    function select(next?: AnimeReference) {
        setSelectedAnime(next);
        onChange(next?.id);
    }

    return (
        <Column style={{ "--gap": "8px" }}>
            <Row style={{ "--align-items": "center", "--justify-content": "space-between", "--gap": "8px" }}>
                <Text>Linked anime</Text>
                {!selectedAnime && (
                    <Text as="button" type="button" link disabled={disabled} onClick={() => setSearchingAnime(true)}>
                        Attach anime
                    </Text>
                )}
            </Row>
            {selectedAnime ? <AnimeSummaryCard anime={selectedAnime} /> : <Text color="text-muted">Unlinked</Text>}
            {selectedAnime && (
                <Text as="button" type="button" link disabled={disabled} onClick={() => select(undefined)}>
                    Reset anime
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
                        select(item);
                        setSearchingAnime(false);
                    }}
                    onClose={() => setSearchingAnime(false)}
                />
            )}
        </Column>
    );
}

const LINK_FIELDS: Record<SubmissionType, ComponentType<LinkFieldProps>> = {
    ANIME: AnimeLinkField,
    ARTIST: EntityLinkField,
};

interface SubmissionModerationFormProps {
    submission: ReviewSubmission;
    onSaved: () => Promise<ReviewSubmission | null | undefined>;
}

export function SubmissionModerationForm({ submission, onSaved }: SubmissionModerationFormProps) {
    const { me } = useAuth();
    const { moderators, loading: moderatorsLoading, error: moderatorsError } = useModerators();
    const LinkField = LINK_FIELDS[submission.type];

    const [moderatorId, setModeratorId] = useState(submission.moderator?.id ?? null);
    const [notes, setNotes] = useState(submission.moderatorNotes ?? "");
    const [status, setStatus] = useState(submission.status);
    const [linkedId, setLinkedId] = useState<number>();
    const [linkKey, setLinkKey] = useState(0);
    const [busy, setBusy] = useState(false);
    const { dispatchToast } = useToasts();
    const [error, setError] = useState<string>();

    const moderatorChanged = moderatorId !== (submission.moderator?.id ?? null);
    const notesChanged = notes.trim() !== (submission.moderatorNotes ?? "");
    const statusChanged = status !== submission.status;
    const animeToAttach = submission.anime ? undefined : linkedId;
    const changed = moderatorChanged || notesChanged || statusChanged || animeToAttach !== undefined;

    const showFormerModerator =
        !!submission.moderator && !moderators.some((moderator) => moderator.id === submission.moderator?.id);

    async function save(input: SubmissionReviewInput, animeId?: number) {
        if (busy) return;

        setBusy(true);
        setError(undefined);
        try {
            await SAVE_REVIEW[submission.type](input, animeId);

            const saved = await onSaved();
            if (saved) {
                setModeratorId(saved.moderator?.id ?? null);
                setNotes(saved.moderatorNotes ?? "");
                setStatus(saved.status);
                setLinkedId(undefined);
                setLinkKey((key) => key + 1);
            }
            dispatchToast(
                `submission-review-${submission.id}`,
                <Toast>Submission #{submission.id} review saved.</Toast>,
            );
        } catch (error) {
            setError(getErrorMessage(error, "Unable to save the review."));
        } finally {
            setBusy(false);
        }
    }

    function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!changed || submission.status !== "LOCKED") return;

        void save(
            {
                submissionId: submission.id,
                ...(moderatorChanged ? { moderatorId } : {}),
                ...(notesChanged ? { moderatorNotes: notes.trim() || null } : {}),
                ...(statusChanged ? { status } : {}),
            },
            animeToAttach,
        );
    }

    if (submission.status === "PENDING") {
        return (
            <Column style={{ "--gap": "20px" }}>
                <SubmissionModerationDetails submission={submission} canModerate />
                <Button
                    type="button"
                    variant="primary"
                    disabled={busy}
                    onClick={() => void save({ submissionId: submission.id, status: "LOCKED" })}
                >
                    <Busy isBusy={busy}>Lock submission</Busy>
                </Button>
                {error && (
                    <Text role="alert" color="text-warning">
                        {error}
                    </Text>
                )}
            </Column>
        );
    }

    return (
        <Column as="form" onSubmit={(event) => void handleSubmit(event)} style={{ "--gap": "20px" }}>
            <Text variant="h2">Moderation</Text>

            <LinkField key={linkKey} submission={submission} disabled={busy} onChange={setLinkedId} />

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
            {error && (
                <Text role="alert" color="text-warning">
                    {error}
                </Text>
            )}
        </Column>
    );
}
