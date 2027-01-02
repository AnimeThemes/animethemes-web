import { useState } from "react";
import styled from "styled-components";

import { faPen } from "@fortawesome/free-solid-svg-icons";

import { Column, Row } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { StudioSummaryCard } from "@/components/card/StudioSummaryCard";
import { SummaryCard } from "@/components/card/SummaryCard";
import { EntityCreateModal } from "@/components/dialog/EntityCreateModal";
import { ReviewPanelButton, ReviewRecordEditor } from "@/components/editor/ReviewRecordEditor";
import { ReviewRecordForm } from "@/components/form/ReviewRecordForm";
import { Icon } from "@/components/icon/Icon";
import { ReviewRecordGroup } from "@/components/layout/ReviewRecordGroup";
import { submissionStatusLabels } from "@/components/tag/SubmissionStatusBadge";
import { Text } from "@/components/text/Text";
import { Busy } from "@/components/utils/Busy";
import type { SubmissionChangeStatus } from "@/graphql/generated/graphql";
import { type ReviewRecordState, type ReviewSaveProps, useReviewRecord } from "@/hooks/useReviewRecord";
import {
    getReviewEntityChoice,
    type ReviewBlock,
    type ReviewEntityChoice,
    type ReviewRecord,
    type ReviewValues,
} from "@/utils/submissionReview";

const StyledCardRow = styled(Row)`
    --align-items: center;
    --gap: 12px;

    width: 100%;

    > :first-child {
        flex: 1;
        min-width: min(100%, 220px);
    }
`;

type AssociationKind = "series" | "studio";

interface ReviewAssociationProps extends ReviewSaveProps {
    block: ReviewBlock;
}

export function ReviewAssociationEditor({ block, ...props }: ReviewAssociationProps) {
    const link = block.records.find((record) => record.kind === "animeSeries" || record.kind === "animeStudio");
    const draft = block.records.find((record) => record.kind === "series" || record.kind === "studio");
    const resources = block.records.filter((record) => record.kind === "resource");

    if (!link) {
        return null;
    }

    const kind: AssociationKind = link.kind === "animeSeries" ? "series" : "studio";

    return (
        <Column style={{ "--gap": "12px" }}>
            {draft ? (
                <DraftAssociation kind={kind} link={link} draft={draft} {...props} />
            ) : (
                <ExistingAssociation kind={kind} link={link} {...props} />
            )}
            {resources.length > 0 && (
                <ReviewRecordGroup>
                    {resources.map((record) => (
                        <ReviewRecordEditor key={record.key} record={record} {...props} />
                    ))}
                </ReviewRecordGroup>
            )}
        </Column>
    );
}

function getDraftChoice(kind: AssociationKind, values: ReviewValues): Pick<ReviewEntityChoice, "label" | "slug"> {
    const title = kind === "series" ? values["title.romaji"] : values.name;

    return {
        label: typeof title === "string" && title ? title : `Untitled ${kind}`,
        slug: typeof values.slug === "string" ? values.slug : null,
    };
}

interface AssociationCardProps {
    kind: AssociationKind;
    choice: Pick<ReviewEntityChoice, "label" | "slug" | "studio">;
    draft: boolean;
}

function AssociationCard({ kind, choice, draft }: AssociationCardProps) {
    if (kind === "studio" && choice.studio && !draft) {
        return <StudioSummaryCard studio={choice.studio} />;
    }

    return (
        <SummaryCard
            title={choice.label}
            description={choice.slug || undefined}
            to={!draft && choice.slug ? `/${kind}/${choice.slug}` : undefined}
        />
    );
}

interface LinkActionProps {
    kind: AssociationKind;
    link: ReviewRecordState;
    ready: boolean;
    readOnly: boolean;
}

function LinkAction({ kind, link, ready, readOnly }: LinkActionProps) {
    if (readOnly) {
        return null;
    }

    if (!link.isNew && !link.dirty) {
        return (
            <Text variant="small" color="text-primary">
                Linked
            </Text>
        );
    }

    return (
        <Button type="button" variant="primary" disabled={!ready || !link.canSave} onClick={() => void link.save()}>
            <Busy isBusy={link.busy}>{link.isNew ? `Attach ${kind}` : "Save link"}</Busy>
        </Button>
    );
}

interface RejectActionProps {
    record: ReviewRecord;
    changes: Array<ReviewRecordState>;
}

function RejectAction({ record, changes }: RejectActionProps) {
    const reviewable = changes.filter((change) => change.canReview);

    if (!reviewable.length) {
        return null;
    }

    const status = record.status === "REJECTED" ? "PENDING" : "REJECTED";

    async function review(next: SubmissionChangeStatus) {
        for (const change of reviewable) {
            await change.review(next);
        }
    }

    return (
        <>
            {reviewable.every((change) => change.canAccept) && (
                <Button type="button" variant="primary" onClick={() => void review("ACCEPTED")}>
                    Accept
                </Button>
            )}
            <Button type="button" variant="silent" onClick={() => void review(status)}>
                {status === "PENDING" ? "Undo rejection" : "Reject"}
            </Button>
        </>
    );
}

interface ExistingAssociationProps extends ReviewSaveProps {
    kind: AssociationKind;
    link: ReviewRecord;
}

function ExistingAssociation({ kind, link: record, ...props }: ExistingAssociationProps) {
    const link = useReviewRecord({ record, ...props });
    const field = record.fields[0];
    const choice = getReviewEntityChoice(field, link.values[field.path]);

    return (
        <Column style={{ "--gap": "8px" }}>
            <StyledCardRow $wrap>
                <AssociationCard kind={kind} choice={choice ?? { label: "Unknown entity" }} draft={!!choice?.draft} />
                {record.panels?.studioId && (
                    <ReviewPanelButton panel={record.panels.studioId} label="Review studio" {...props} />
                )}
                <LinkAction kind={kind} link={link} ready readOnly={props.readOnly} />
                <RejectAction record={record} changes={[link]} />
            </StyledCardRow>
            <Text variant="small" color={choice?.draft ? "text-warning" : "text-muted"}>
                {choice?.draft ? "Draft" : "Existing record"}
            </Text>
            {!props.readOnly && link.waitingReason && (
                <Text variant="small" color="text-muted">
                    {link.waitingReason}
                </Text>
            )}
            {link.error && (
                <Text role="alert" color="text-warning">
                    {link.error}
                </Text>
            )}
        </Column>
    );
}

interface DraftAssociationProps extends ExistingAssociationProps {
    draft: ReviewRecord;
}

function DraftAssociation({ kind, link: linkRecord, draft, ...props }: DraftAssociationProps) {
    const [editing, setEditing] = useState(false);
    const entity = useReviewRecord({ record: draft, ...props });
    const link = useReviewRecord({ record: linkRecord, ...props });

    const entitySaved = !entity.isNew && !entity.dirty && !entity.busy;
    const published = !props.readOnly && entitySaved;
    const choice = getDraftChoice(kind, entity.values);
    const hint = entity.waitingReason || (!entitySaved ? "Save the draft before attaching it." : link.waitingReason);
    const error = entity.error || link.error;

    let statusLabel = published ? "Existing record" : "Draft";

    if (draft.status && draft.status !== "PENDING") {
        statusLabel = submissionStatusLabels[draft.status];
    }

    return (
        <Column style={{ "--gap": "12px" }}>
            <StyledCardRow $wrap>
                <AssociationCard kind={kind} choice={choice} draft={!published} />
                <Row $wrap style={{ "--align-items": "center", "--gap": "8px" }}>
                    {!props.readOnly && (
                        <>
                            <Button
                                type="button"
                                variant="silent"
                                isCircle
                                title={published ? `Edit ${kind}` : `Edit ${kind} draft`}
                                disabled={entity.busy || link.busy}
                                onClick={() => setEditing(true)}
                            >
                                <Icon icon={faPen} />
                            </Button>
                            {!entitySaved && (
                                <Button
                                    type="button"
                                    disabled={!entity.canSave || link.busy}
                                    onClick={() => void entity.save()}
                                >
                                    <Busy isBusy={entity.busy}>Save {kind}</Busy>
                                </Button>
                            )}
                        </>
                    )}
                    <LinkAction kind={kind} link={link} ready={entitySaved} readOnly={props.readOnly} />
                    <RejectAction record={linkRecord} changes={[entity, link]} />
                </Row>
            </StyledCardRow>
            <Text variant="small" color={published ? "text-muted" : "text-warning"}>
                {statusLabel}
            </Text>
            {!props.readOnly && hint && (
                <Text variant="small" color="text-muted">
                    {hint}
                </Text>
            )}
            {error && (
                <Text role="alert" color="text-warning">
                    {error}
                </Text>
            )}
            {editing && !props.readOnly && (
                <EntityCreateModal<ReviewValues>
                    title={`Edit ${kind} draft`}
                    submitLabel="Apply changes"
                    initialValue={() => entity.values}
                    renderFields={(values, setValues) => (
                        <>
                            <AssociationCard kind={kind} draft choice={getDraftChoice(kind, values)} />
                            <ReviewRecordForm
                                record={draft}
                                values={values}
                                onChange={(changes) => setValues((previous) => ({ ...previous, ...changes }))}
                            />
                        </>
                    )}
                    onClose={() => setEditing(false)}
                    onCreate={(values) => {
                        entity.update(values);
                        setEditing(false);
                    }}
                />
            )}
        </Column>
    );
}
