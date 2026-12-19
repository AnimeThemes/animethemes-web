import { useState } from "react";
import styled from "styled-components";

import { faPen } from "@fortawesome/free-solid-svg-icons";

import { Column, Row } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { StudioSummaryCard } from "@/components/card/StudioSummaryCard";
import { SummaryCard } from "@/components/card/SummaryCard";
import { ReviewRecordForm } from "@/components/form/ReviewRecordForm";
import { Icon } from "@/components/icon/Icon";
import { EntityCreateModal } from "@/components/modal/EntityCreateModal";
import { Repeater } from "@/components/repeater/Repeater";
import { ReviewRecordEditor, ReviewRecordGroup } from "@/components/submission/ReviewRecordEditor";
import { Text } from "@/components/text/Text";
import { Busy } from "@/components/utils/Busy";
import { type ReviewRecordState, type ReviewSaveProps, useReviewRecord } from "@/hooks/useReviewRecord";
import type { AssociationKind, ReviewAssociationItem } from "@/utils/reviewStages";
import {
    getReviewEntityChoice,
    type ReviewEntityChoice,
    type ReviewNode,
    type ReviewProgress,
    type ReviewValues,
} from "@/utils/reviewTree";

const CardContent = styled.div`
    flex: 1;
    min-width: min(100%, 220px);
`;

const AssociationCardRow = styled(Row)`
    --align-items: center;
    --gap: 12px;
    width: 100%;
`;

interface AssociationProps extends ReviewSaveProps {
    kind: AssociationKind;
    item: ReviewAssociationItem;
    progress?: ReviewProgress;
}

/** Display name and slug of a drafted series or studio, taken from its form values. */
function getDraftChoice(kind: AssociationKind, values: ReviewValues): Pick<ReviewEntityChoice, "label" | "slug"> {
    const title = kind === "series" ? values["title.romaji"] : values.name;
    return {
        label: typeof title === "string" && title ? title : `Untitled ${kind}`,
        slug: typeof values.slug === "string" ? values.slug : null,
    };
}

function AssociationCard({
    kind,
    choice,
    draft,
}: {
    kind: AssociationKind;
    choice: Pick<ReviewEntityChoice, "label" | "slug" | "studio">;
    draft: boolean;
}) {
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

function StudioResources({ item, progress, title, ...props }: Omit<AssociationProps, "kind"> & { title: string }) {
    if (!item.resources.length) return null;

    return (
        <ReviewRecordGroup>
            {item.resources.map((node) => (
                <ReviewRecordEditor
                    key={node.key}
                    node={node}
                    parent={`Studio · ${title}`}
                    saved={progress?.[node.key]}
                    {...props}
                />
            ))}
        </ReviewRecordGroup>
    );
}

function LinkAction({
    kind,
    link,
    ready,
    readOnly,
}: {
    kind: AssociationKind;
    link: ReviewRecordState;
    ready: boolean;
    readOnly: boolean;
}) {
    if (readOnly) return null;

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

/** A link to a series/studio that already exists in the database. */
function ExistingAssociation({ kind, item, progress, ...props }: AssociationProps) {
    const link = useReviewRecord({ node: item.association, saved: progress?.[item.association.key], ...props });
    const field = item.association.fields[0];
    const choice = getReviewEntityChoice(field, link.values[field.path]);

    return (
        <Column style={{ "--gap": "8px" }}>
            <AssociationCardRow $wrap>
                <CardContent>
                    <AssociationCard
                        kind={kind}
                        choice={choice ?? { label: "Unknown entity" }}
                        draft={!!choice?.draft}
                    />
                </CardContent>
                <LinkAction kind={kind} link={link} ready readOnly={props.readOnly} />
            </AssociationCardRow>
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
            {kind === "studio" && (
                <StudioResources item={item} progress={progress} title={choice?.label ?? "Unknown studio"} {...props} />
            )}
        </Column>
    );
}

/** A link to a series/studio drafted in the submission: the draft is saved first, then attached. */
function DraftAssociation({ kind, item, draft, progress, ...props }: AssociationProps & { draft: ReviewNode }) {
    const [editing, setEditing] = useState(false);
    const entity = useReviewRecord({ node: draft, saved: progress?.[draft.key], ...props });
    const link = useReviewRecord({ node: item.association, saved: progress?.[item.association.key], ...props });

    const entitySaved = !entity.isNew && !entity.dirty && !entity.busy;
    const published = !props.readOnly && entitySaved;
    const choice = getDraftChoice(kind, entity.values);
    const hint = entity.waitingReason || (!entitySaved ? "Save the draft before attaching it." : link.waitingReason);
    const error = entity.error || link.error;

    let statusLabel = "Draft";
    if (published) statusLabel = entity.savedMatches ? "Published draft" : "Draft matches existing";

    return (
        <Column style={{ "--gap": "12px" }}>
            <AssociationCardRow $wrap>
                <CardContent>
                    <AssociationCard kind={kind} choice={choice} draft={!published} />
                </CardContent>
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
                </Row>
            </AssociationCardRow>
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
            {kind === "studio" && <StudioResources item={item} progress={progress} title={choice.label} {...props} />}
            {editing && !props.readOnly && (
                <EntityCreateModal<ReviewValues>
                    title={`Edit ${kind} draft`}
                    submitLabel="Apply changes"
                    initialValue={() => entity.values}
                    renderFields={(values, setValues) => (
                        <>
                            <AssociationCard kind={kind} draft choice={getDraftChoice(kind, values)} />
                            <ReviewRecordForm
                                node={draft}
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

interface ReviewAssociationRepeaterProps extends ReviewSaveProps {
    kind: AssociationKind;
    items: Array<ReviewAssociationItem>;
    progress?: ReviewProgress;
}

export function ReviewAssociationRepeater({ kind, items, ...props }: ReviewAssociationRepeaterProps) {
    return (
        <Repeater
            value={items}
            onChange={() => {}}
            getKey={(item) => item.association.key}
            canRemove={() => false}
            alignItems="center"
            renderItem={(item) =>
                item.draft ? (
                    <DraftAssociation kind={kind} item={item} draft={item.draft} {...props} />
                ) : (
                    <ExistingAssociation kind={kind} item={item} {...props} />
                )
            }
        />
    );
}
