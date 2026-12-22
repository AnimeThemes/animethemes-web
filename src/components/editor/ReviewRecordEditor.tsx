import { useState } from "react";
import styled from "styled-components";

import { faChevronDown, faChevronUp } from "@fortawesome/free-solid-svg-icons";

import { Column, Row } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { ReviewRecordFields } from "@/components/form/ReviewRecordFields";
import { Icon } from "@/components/icon/Icon";
import { Text } from "@/components/text/Text";
import { Busy } from "@/components/utils/Busy";
import { type ReviewRecordProps, type ReviewRecordState, useReviewRecord } from "@/hooks/useReviewRecord";
import theme from "@/theme";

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
    return { label: state.savedMatches ? "Saved" : "Up to date", color: "text-muted" };
}

export function ReviewRecordEditor({ record, readOnly, ...props }: ReviewRecordProps) {
    const state = useReviewRecord({ record, readOnly, ...props });
    const [expandedSaved, setExpandedSaved] = useState(false);

    const canCollapse = !readOnly && state.savedMatches && !state.dirty && !state.busy && !state.error;
    const collapsed = canCollapse && !expandedSaved;
    const status = getRecordStatus(state);

    return (
        <StyledRecord>
            <Row $wrap style={{ "--align-items": "center", "--justify-content": "space-between", "--gap": "8px" }}>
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
                {!readOnly && (
                    <Row style={{ "--align-items": "center", "--gap": "8px" }}>
                        <Text variant="small" color={status.color}>
                            {status.label}
                        </Text>
                        {canCollapse && (
                            <Button
                                type="button"
                                variant="silent"
                                isCircle
                                title={collapsed ? "Expand saved record" : "Collapse saved record"}
                                aria-expanded={!collapsed}
                                onClick={() => setExpandedSaved(collapsed)}
                            >
                                <Icon icon={collapsed ? faChevronDown : faChevronUp} />
                            </Button>
                        )}
                    </Row>
                )}
            </Row>
            {!collapsed && (
                <Column
                    as="form"
                    noValidate
                    onSubmit={(event) => {
                        event.preventDefault();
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
                            {state.canDelete && (
                                <Button type="button" variant="silent" onClick={() => void state.remove()}>
                                    Remove change
                                </Button>
                            )}
                            <Button type="submit" variant="primary" disabled={!state.canSave}>
                                <Busy isBusy={state.busy}>Save</Busy>
                            </Button>
                        </Row>
                    )}
                    {state.error && (
                        <Text role="alert" color="text-warning">
                            {state.error}
                        </Text>
                    )}
                </Column>
            )}
        </StyledRecord>
    );
}
