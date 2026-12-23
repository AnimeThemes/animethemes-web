import { useState } from "react";
import styled from "styled-components";

import { useMutation } from "@apollo/client/react";

import { Column } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { SubmissionStatusBadge } from "@/components/tag/SubmissionStatusBadge";
import { Text } from "@/components/text/Text";
import { Toast } from "@/components/toast/Toast";
import { Busy } from "@/components/utils/Busy";
import { useToasts } from "@/context/toastContext";
import { graphql } from "@/graphql/generated";
import type { ImageableType } from "@/graphql/generated/graphql";
import { deleteSubmissionChange, reviewSubmissionChange } from "@/lib/client/content";
import { getErrorMessage } from "@/utils/errorHandling";
import type { ReviewSubmission } from "@/utils/submissionReview";

const PUBLISH_IMAGE_SUBMISSION_MUTATION = graphql(`
    mutation PublishImageSubmission($input: PublishImageSubmissionInput!) {
        publishImageSubmission(input: $input) {
            id
        }
    }
`);

const StyledImageGrid = styled.div`
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
    gap: 16px;
`;

const StyledPreview = styled.img`
    width: 100%;
    aspect-ratio: 2 / 3;
    object-fit: cover;
    border-radius: 6px;
`;

type ImageChange = ReviewSubmission["images"][number];

interface ImageTarget {
    label: string;
    entity?: ImageableType;
    blockedReason?: string;
}

function resolveTarget(change: ImageChange, animeId?: number): ImageTarget {
    const { artistSubmission, studioSubmission } = change;
    const artist = change.artist ?? change.artistChange?.artist;
    const studio = change.studio ?? change.studioChange?.studio;

    if (artist) {
        return { label: `Artist · ${artist.name.main}`, entity: { artist: artist.id } };
    }

    if (artistSubmission) {
        return { label: `New artist · ${artistSubmission.name.main}`, blockedReason: "Save the artist first." };
    }

    if (studio) {
        return { label: `Studio · ${studio.name}`, entity: { studio: studio.id } };
    }

    if (studioSubmission) {
        return { label: `New studio · ${studioSubmission.name}`, blockedReason: "Save the studio first." };
    }

    return animeId === undefined
        ? { label: "Anime", blockedReason: "Save the anime first." }
        : { label: "Anime", entity: { anime: animeId } };
}

function ImageReviewItem({
    change,
    target,
    readOnly,
    canRemove,
    onPublished,
}: {
    change: ImageChange;
    target: ImageTarget;
    readOnly: boolean;
    canRemove: boolean;
    onPublished: () => Promise<unknown>;
}) {
    const { dispatchToast } = useToasts();
    const [publish, { loading }] = useMutation(PUBLISH_IMAGE_SUBMISSION_MUTATION);
    const [removing, setRemoving] = useState(false);
    const [error, setError] = useState<string>();
    const draft = change.imageSubmission;
    const rejected = change.status === "REJECTED";
    const link = change.image?.link ?? draft?.link;

    async function handlePublish() {
        if (!draft || !target.entity) return;

        setError(undefined);
        try {
            await publish({ variables: { input: { imageSubmissionId: draft.id, entity: target.entity } } });
            dispatchToast(`image-${draft.id}`, <Toast>Image published.</Toast>);
            await onPublished();
        } catch (error) {
            setError(getErrorMessage(error, "Unable to publish the image."));
        }
    }

    async function handleReview() {
        setRemoving(true);
        setError(undefined);
        try {
            await reviewSubmissionChange({ id: change.id, status: rejected ? "PENDING" : "REJECTED" });
            await onPublished();
        } catch (error) {
            setError(getErrorMessage(error, "Unable to review the image."));
        } finally {
            setRemoving(false);
        }
    }

    async function handleRemove() {
        setRemoving(true);
        setError(undefined);
        try {
            await deleteSubmissionChange(change.id);
            dispatchToast(`image-remove-${change.id}`, <Toast>Image removed.</Toast>);
            await onPublished();
        } catch (error) {
            setError(getErrorMessage(error, "Unable to remove the image."));
        } finally {
            setRemoving(false);
        }
    }

    return (
        <Column style={{ "--gap": "8px" }}>
            {link ? (
                <StyledPreview src={link} alt={`Submitted image for ${target.label}`} />
            ) : (
                <Text color="text-muted">Preview unavailable.</Text>
            )}
            <Text variant="small" wrapAnywhere>
                {target.label}
            </Text>
            {change.status !== "PENDING" && (readOnly || change.status !== "REJECTED") ? (
                <SubmissionStatusBadge status={change.status} />
            ) : canRemove ? (
                <Button type="button" variant="silent" disabled={removing} onClick={() => void handleRemove()}>
                    <Busy isBusy={removing}>Remove</Busy>
                </Button>
            ) : readOnly ? (
                <SubmissionStatusBadge status={change.status} />
            ) : (
                <>
                    {rejected && <SubmissionStatusBadge status={change.status} />}
                    <Button
                        type="button"
                        variant="primary"
                        disabled={loading || removing || rejected || !draft || !target.entity}
                        onClick={() => void handlePublish()}
                    >
                        <Busy isBusy={loading}>Publish</Busy>
                    </Button>
                    <Button
                        type="button"
                        variant="silent"
                        disabled={loading || removing}
                        onClick={() => void handleReview()}
                    >
                        <Busy isBusy={removing}>{rejected ? "Undo rejection" : "Reject"}</Busy>
                    </Button>
                    {target.blockedReason && (
                        <Text variant="small" color="text-muted">
                            {target.blockedReason}
                        </Text>
                    )}
                </>
            )}
            {error && (
                <Text role="alert" variant="small" color="text-warning">
                    {error}
                </Text>
            )}
        </Column>
    );
}

interface SubmissionImageReviewProps {
    submission: ReviewSubmission;
    animeId?: number;
    readOnly: boolean;
    canRemove?: boolean;
    onPublished: () => Promise<unknown>;
}

export function SubmissionImageEditor({
    submission,
    animeId,
    readOnly,
    canRemove = false,
    onPublished,
}: SubmissionImageReviewProps) {
    if (!submission.images.length) return null;

    return (
        <Column style={{ "--gap": "12px" }}>
            <Text variant="small" color="text-muted">
                The small cover is generated when the image is published.
            </Text>
            <StyledImageGrid>
                {submission.images.map((change) => (
                    <ImageReviewItem
                        key={change.id}
                        change={change}
                        target={resolveTarget(change, animeId)}
                        readOnly={readOnly}
                        canRemove={canRemove}
                        onPublished={onPublished}
                    />
                ))}
            </StyledImageGrid>
        </Column>
    );
}
