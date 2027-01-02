import { type ReactNode, useState } from "react";
import styled from "styled-components";

import { faChevronDown, faChevronUp, faMagnifyingGlass, faPen } from "@fortawesome/free-solid-svg-icons";

import { Column, Row } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { SummaryCard } from "@/components/card/SummaryCard";
import { EntityModal } from "@/components/dialog/EntityModal";
import { SubmissionImageEditor } from "@/components/editor/SubmissionImageEditor";
import { ReviewRecordFields } from "@/components/form/ReviewRecordFields";
import { Icon } from "@/components/icon/Icon";
import { ReviewRecordGroup } from "@/components/layout/ReviewRecordGroup";
import { ReviewSections } from "@/components/switcher/ReviewSectionNavigation";
import { SubmissionStatusBadge } from "@/components/tag/SubmissionStatusBadge";
import { Text } from "@/components/text/Text";
import { Busy } from "@/components/utils/Busy";
import {
    type ReviewRecordProps,
    type ReviewRecordState,
    type ReviewSaveProps,
    useReviewRecord,
} from "@/hooks/useReviewRecord";
import theme from "@/theme";
import type { ReviewPanel, ReviewRecord } from "@/utils/submissionReview";

const StyledReviewCard = styled.div`
    position: relative;
    min-width: 0;
    margin-top: 8px;
`;

const StyledCardActions = styled.div`
    display: flex;
    align-items: center;
    gap: 6px;
    position: absolute;
    inset-block-start: -8px;
    inset-inline-end: 8px;
    z-index: 1;
`;

const StyledCardAction = styled(Button)`
    padding: 8px;
`;

const StyledChangesBadge = styled(Text)`
    padding: 4px 8px;
    border-radius: 999px;
    background: ${theme.colors["solid-on-card"]};
`;

const reviewSections: ReadonlyArray<{ key: string; label: string; kinds: Array<ReviewRecord["kind"]> }> = [
    { key: "general", label: "General", kinds: ["song", "artist", "member"] },
    { key: "staff", label: "Staff", kinds: ["songStaff"] },
    { key: "members", label: "Members", kinds: ["artistMember"] },
    { key: "synonyms", label: "Synonyms", kinds: ["synonym"] },
    { key: "resources", label: "Resources", kinds: ["resource"] },
];

const StyledRecord = styled(Column)`
    --gap: 20px;

    padding: 20px;
    min-width: 0;

    @media (max-width: 600px) {
        padding: 14px;
    }
`;

const StyledComparison = styled.div`
    display: grid;
    grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
    gap: 24px;
    align-items: start;

    > :first-child {
        padding-right: 24px;
        border-right: 1px solid color-mix(in srgb, ${theme.colors.text} 12%, transparent);
    }

    @media (max-width: 720px) {
        grid-template-columns: 1fr;

        > :first-child {
            padding-right: 0;
            padding-bottom: 16px;
            border-right: 0;
            border-bottom: 1px solid color-mix(in srgb, ${theme.colors.text} 12%, transparent);
        }
    }
`;

type StatusColor = "text-muted" | "text-primary" | "text-warning";

function getRecordStatus(state: ReviewRecordState): { label: string; color: StatusColor } {
    if (state.busy) return { label: "Saving…", color: "text-muted" };
    if (state.error) return { label: "Save failed", color: "text-warning" };
    if (state.waitingReason) return { label: "Waiting", color: "text-muted" };
    if (state.missingRequired) return { label: "Needs input", color: "text-warning" };
    if (state.dirty) return { label: "Ready to save", color: "text-primary" };
    return { label: "Up to date", color: "text-muted" };
}

export function ReviewPanelButton({
    panel,
    label = panel.title,
    card,
    ...props
}: ReviewSaveProps & { panel: ReviewPanel; label?: string; card?: ReactNode }) {
    const [open, setOpen] = useState(false);

    let reviewCard = card;

    if (reviewCard == null && panel.kind !== "studio") {
        reviewCard = <SummaryCard title={panel.title} description={panel.draft && "Draft"} />;
    }

    function renderRecords(records: Array<ReviewRecord>) {
        if (records.length === 0) return;

        return (
            <ReviewRecordGroup>
                {records.map((record) => (
                    <ReviewRecordEditor key={record.key} record={record} {...props} />
                ))}
            </ReviewRecordGroup>
        );
    }

    const images =
        panel.images.length > 0 ? (
            <SubmissionImageEditor
                images={panel.images}
                readOnly={props.readOnly || props.submissionId !== undefined}
                canRemove={!props.readOnly && props.submissionId !== undefined}
                onPublished={props.onSaved}
            />
        ) : undefined;

    return (
        <>
            {reviewCard ? (
                <StyledReviewCard>
                    {reviewCard}
                    <StyledCardActions>
                        {panel.kind === "song" && panel.records.length > 0 && (
                            <StyledChangesBadge variant="small" color="text-primary" weight="600">
                                Proposed changes
                            </StyledChangesBadge>
                        )}
                        <StyledCardAction
                            type="button"
                            isCircle
                            aria-label={`Review ${panel.title}`}
                            title={`Review ${panel.title}`}
                            onClick={() => setOpen(true)}
                        >
                            <Icon icon={props.readOnly ? faMagnifyingGlass : faPen} aria-hidden />
                        </StyledCardAction>
                    </StyledCardActions>
                </StyledReviewCard>
            ) : (
                <Row $wrap style={{ "--align-items": "center", "--gap": "8px" }}>
                    <Button type="button" style={{ gap: "8px" }} onClick={() => setOpen(true)}>
                        {!props.readOnly && <Icon icon={faPen} aria-hidden />}
                        {label}
                    </Button>
                    {panel.draft && (
                        <Text variant="small" color="text-warning">
                            Draft
                        </Text>
                    )}
                </Row>
            )}
            {open && (
                <EntityModal title={panel.title} width={1160} onClose={() => setOpen(false)}>
                    <Column style={{ "--gap": "20px" }}>
                        {panel.kind === "studio" ? (
                            <>
                                {renderRecords(panel.records)}
                                {images && (
                                    <Column style={{ "--gap": "12px" }}>
                                        <Text variant="h2">Images</Text>
                                        {images}
                                    </Column>
                                )}
                            </>
                        ) : (
                            <ReviewModalSections panel={panel} images={images} renderRecords={renderRecords} />
                        )}
                        <Row style={{ "--justify-content": "flex-end" }}>
                            <Button type="button" onClick={() => setOpen(false)}>
                                Close
                            </Button>
                        </Row>
                    </Column>
                </EntityModal>
            )}
        </>
    );
}

function ReviewModalSections({
    panel,
    images,
    renderRecords,
}: {
    panel: ReviewPanel;
    images: ReactNode;
    renderRecords: (records: Array<ReviewRecord>) => ReactNode;
}) {
    const sections = reviewSections.map(({ key, label, kinds }) => {
        const records = panel.records.filter(({ kind }) => kinds.includes(kind));
        return { key, label, count: records.length, content: renderRecords(records) };
    });

    if (images) {
        sections.push({ key: "images", label: "Images", count: panel.images.length, content: images });
    }

    return (
        <ReviewSections sections={sections.filter(({ count }) => count > 0)} label={`${panel.title} review sections`} />
    );
}

export function ReviewRecordEditor({
    record,
    readOnly,
    showTitle = true,
    ...props
}: ReviewRecordProps & { showTitle?: boolean }) {
    const state = useReviewRecord({ record, readOnly, ...props });
    const [expandedSaved, setExpandedSaved] = useState(false);

    const untouched = Object.keys(state.edits).length === 0;
    const showsReview = !!record.status && state.reviewed && (readOnly || untouched);
    const canCollapse = !readOnly && state.reviewed && untouched && !state.busy && !state.error;
    const collapsed = canCollapse && !expandedSaved;
    const status = getRecordStatus(state);

    return (
        <StyledRecord>
            {(showTitle || !readOnly || showsReview) && (
                <Row
                    $wrap
                    style={{
                        "--align-items": "center",
                        "--justify-content": showTitle ? "space-between" : "flex-end",
                        "--gap": "8px",
                    }}
                >
                    {showTitle && (
                        <Column style={{ "--gap": "4px", minWidth: 0 }}>
                            <Text weight="bold" wrapAnywhere>
                                {record.title}
                            </Text>
                            {record.subtitle && (
                                <Text variant="small" color="text-muted" wrapAnywhere>
                                    {record.subtitle}
                                </Text>
                            )}
                        </Column>
                    )}
                    {(!readOnly || showsReview) && (
                        <Row style={{ "--align-items": "center", "--gap": "8px" }}>
                            {showsReview && record.status ? (
                                <SubmissionStatusBadge status={record.status} />
                            ) : (
                                <Text variant="small" color={status.color}>
                                    {status.label}
                                </Text>
                            )}
                            {canCollapse && (
                                <Button
                                    type="button"
                                    variant="silent"
                                    isCircle
                                    title={collapsed ? "Expand reviewed record" : "Collapse reviewed record"}
                                    aria-expanded={!collapsed}
                                    onClick={() => setExpandedSaved(collapsed)}
                                >
                                    <Icon icon={collapsed ? faChevronDown : faChevronUp} />
                                </Button>
                            )}
                        </Row>
                    )}
                </Row>
            )}
            {!collapsed && (
                <Column
                    as="form"
                    noValidate
                    onSubmit={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        if (state.canSave) setExpandedSaved(false);
                        void state.save();
                    }}
                    style={{ "--gap": "16px" }}
                >
                    <StyledComparison>
                        <Column style={{ "--gap": "16px", minWidth: 0 }}>
                            <Text variant="h2">Current data</Text>
                            {state.isNew ? (
                                <Text color="text-muted" italics>
                                    No current record.
                                </Text>
                            ) : (
                                <ReviewRecordFields
                                    record={record}
                                    values={state.currentValues}
                                    current
                                    readOnly
                                    onChange={() => {}}
                                />
                            )}
                        </Column>
                        <Column style={{ "--gap": "16px", minWidth: 0 }}>
                            <Text variant="h2">Proposed data</Text>
                            <ReviewRecordFields
                                record={record}
                                values={state.values}
                                edits={state.edits}
                                selections={state.selections}
                                readOnly={readOnly}
                                disabled={state.busy}
                                onChange={state.update}
                                wrapRelationCard={(panel, card) => (
                                    <ReviewPanelButton
                                        key={panel.key}
                                        panel={panel}
                                        card={card}
                                        readOnly={readOnly}
                                        {...props}
                                    />
                                )}
                            />
                        </Column>
                    </StyledComparison>
                    {!readOnly && (
                        <Row
                            $wrap
                            style={{ "--align-items": "center", "--justify-content": "flex-end", "--gap": "12px" }}
                        >
                            {state.waitingReason && (
                                <Text color="text-muted" variant="small">
                                    {state.waitingReason}
                                </Text>
                            )}
                            {state.canAccept && (
                                <Button type="button" variant="primary" onClick={() => void state.review("ACCEPTED")}>
                                    Accept
                                </Button>
                            )}
                            {state.canReview && (
                                <Button
                                    type="button"
                                    variant="silent"
                                    onClick={() =>
                                        void state.review(record.status === "REJECTED" ? "PENDING" : "REJECTED")
                                    }
                                >
                                    {record.status === "REJECTED" ? "Undo rejection" : "Reject"}
                                </Button>
                            )}
                            {state.canDelete && (
                                <Button type="button" variant="silent" onClick={() => void state.remove()}>
                                    Remove change
                                </Button>
                            )}
                            {!state.canAccept && (
                                <Button type="submit" variant="primary" disabled={!state.canSave}>
                                    <Busy isBusy={state.busy}>Save</Busy>
                                </Button>
                            )}
                        </Row>
                    )}
                    {state.error && (
                        <Text role="alert" color="text-warning">
                            {state.error}
                        </Text>
                    )}
                </Column>
            )}
            {collapsed &&
                Array.from(new Set(Object.values(record.panels ?? {}))).map((panel) => (
                    <ReviewPanelButton key={panel.key} panel={panel} readOnly={readOnly} {...props} />
                ))}
        </StyledRecord>
    );
}
