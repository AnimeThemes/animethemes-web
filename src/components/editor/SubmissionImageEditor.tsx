import { useState } from "react";
import styled from "styled-components";

import { useMutation } from "@apollo/client/react";

import { Column } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { Text } from "@/components/text/Text";
import { Toast } from "@/components/toast/Toast";
import { Busy } from "@/components/utils/Busy";
import { useToasts } from "@/context/toastContext";
import { graphql } from "@/graphql/generated";
import type { ImageableType } from "@/graphql/generated/graphql";
import { deleteSubmissionChange } from "@/lib/client/content";
import { getErrorMessage } from "@/utils/errorHandling";
import type { ReviewProgress, ReviewSubmission } from "@/utils/submissionReview";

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

type ImageComparison = ReviewSubmission["images"][number];

interface ImageTarget {
    label: string;
    entity?: ImageableType;
    blockedReason?: string;
}

function resolveTarget(comparison: ImageComparison, progress: ReviewProgress, animeId?: number): ImageTarget {
    const { artist, artistSubmission, studio, studioSubmission } = comparison.submission;

    if (artist) {
        return { label: `Artist · ${artist.name.main}`, entity: { artist: artist.id } };
    }

    if (artistSubmission) {
        const saved = progress[`draft:artist:${artistSubmission.id}`];
        return saved
            ? { label: `Artist · ${artistSubmission.name.main}`, entity: { artist: saved.id } }
            : { label: `New artist · ${artistSubmission.name.main}`, blockedReason: "Save the artist first." };
    }

    if (studio) {
        return { label: `Studio · ${studio.name}`, entity: { studio: studio.id } };
    }

    if (studioSubmission) {
        const saved = progress[`draft:studio:${studioSubmission.id}`];
        return saved
            ? { label: `Studio · ${studioSubmission.name}`, entity: { studio: saved.id } }
            : { label: `New studio · ${studioSubmission.name}`, blockedReason: "Save the studio first." };
    }

    return animeId === undefined
        ? { label: "Anime", blockedReason: "Save the anime first." }
        : { label: "Anime", entity: { anime: animeId } };
}

function ImageReviewItem({
    comparison,
    target,
    readOnly,
    canRemove,
    onPublished,
}: {
    comparison: ImageComparison;
    target: ImageTarget;
    readOnly: boolean;
    canRemove: boolean;
    onPublished: () => Promise<unknown>;
}) {
    const { dispatchToast } = useToasts();
    const [publish, { loading }] = useMutation(PUBLISH_IMAGE_SUBMISSION_MUTATION);
    const [removing, setRemoving] = useState(false);
    const [error, setError] = useState<string>();
    const draft = comparison.submission.imageSubmission;
    const link = comparison.image?.link ?? draft?.link;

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

    async function handleRemove() {
        setRemoving(true);
        setError(undefined);
        try {
            await deleteSubmissionChange(comparison.id);
            dispatchToast(`image-remove-${comparison.id}`, <Toast>Image removed.</Toast>);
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
            {comparison.image ? (
                <Text variant="small" color="text-primary">
                    Published
                </Text>
            ) : canRemove ? (
                <Button type="button" variant="silent" disabled={removing} onClick={() => void handleRemove()}>
                    <Busy isBusy={removing}>Remove</Busy>
                </Button>
            ) : readOnly ? (
                <Text variant="small" color="text-muted">
                    Pending
                </Text>
            ) : (
                <>
                    <Button
                        type="button"
                        variant="primary"
                        disabled={loading || !draft || !target.entity}
                        onClick={() => void handlePublish()}
                    >
                        <Busy isBusy={loading}>Publish</Busy>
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
    progress: ReviewProgress;
    animeId?: number;
    readOnly: boolean;
    canRemove?: boolean;
    onPublished: () => Promise<unknown>;
}

export function SubmissionImageEditor({
    submission,
    progress,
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
                {submission.images.map((comparison) => (
                    <ImageReviewItem
                        key={comparison.submission.id}
                        comparison={comparison}
                        target={resolveTarget(comparison, progress, animeId)}
                        readOnly={readOnly}
                        canRemove={canRemove}
                        onPublished={onPublished}
                    />
                ))}
            </StyledImageGrid>
        </Column>
    );
}
