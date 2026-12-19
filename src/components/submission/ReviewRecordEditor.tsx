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

/** Bordered container that stacks review records with dividers between them. */
export const ReviewRecordGroup = styled.section`
    border: 1px solid color-mix(in srgb, ${theme.colors.text} 15%, transparent);
    border-radius: 8px;
    min-width: 0;

    > * + * {
        border-top: 1px solid color-mix(in srgb, ${theme.colors.text} 12%, transparent);
    }
`;

const Record = styled(Column)`
    --gap: 20px;

    padding: 20px;
    min-width: 0;

    @media (max-width: 600px) {
        padding: 14px;
    }
`;

const ComparisonColumns = styled.div`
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

function getRecordStatus(record: ReviewRecordState): { label: string; color: StatusColor } {
    if (record.busy) return { label: "Saving…", color: "text-muted" };
    if (record.error) return { label: "Save failed", color: "text-warning" };
    if (record.waitingReason) return { label: "Waiting", color: "text-muted" };
    if (record.missingRequired) return { label: "Needs input", color: "text-warning" };
    if (record.dirty) return { label: "Ready to save", color: "text-primary" };
    return { label: record.savedMatches ? "Saved" : "Up to date", color: "text-muted" };
}

interface ReviewRecordEditorProps extends ReviewRecordProps {
    /** Secondary heading, e.g. the record this one belongs to. */
    parent?: string;
}

/** Side-by-side comparison of a record's current and proposed data, with a save action. */
export function ReviewRecordEditor({ node, parent, readOnly, ...props }: ReviewRecordEditorProps) {
    const record = useReviewRecord({ node, readOnly, ...props });
    const [expandedSaved, setExpandedSaved] = useState(false);

    // Saved, untouched records collapse to keep the page short.
    const canCollapse = !readOnly && record.savedMatches && !record.dirty && !record.busy && !record.error;
    const collapsed = canCollapse && !expandedSaved;
    const status = getRecordStatus(record);

    return (
        <Record>
            <Row $wrap style={{ "--align-items": "center", "--justify-content": "space-between", "--gap": "8px" }}>
                <Column style={{ "--gap": "4px", minWidth: 0 }}>
                    <Text weight="bold" wrapAnywhere>
                        {node.title}
                    </Text>
                    {parent && (
                        <Text variant="small" color="text-muted" wrapAnywhere>
                            {parent}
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
                        if (record.canSave) setExpandedSaved(false);
                        void record.save();
                    }}
                    style={{ "--gap": "16px" }}
                >
                    <ComparisonColumns>
                        <Column style={{ "--gap": "16px", minWidth: 0 }}>
                            <Text variant="h2">Current data</Text>
                            {record.isNew ? (
                                <Text color="text-muted" italics>
                                    No current record.
                                </Text>
                            ) : (
                                <ReviewRecordFields
                                    node={node}
                                    values={record.currentValues}
                                    current
                                    readOnly
                                    onChange={() => {}}
                                />
                            )}
                        </Column>
                        <Column style={{ "--gap": "16px", minWidth: 0 }}>
                            <Text variant="h2">Proposed data</Text>
                            <ReviewRecordFields
                                node={node}
                                values={record.values}
                                edits={record.edits}
                                selections={record.selections}
                                readOnly={readOnly}
                                disabled={record.busy}
                                onChange={record.update}
                            />
                        </Column>
                    </ComparisonColumns>
                    {!readOnly && (
                        <Row
                            $wrap
                            style={{ "--align-items": "center", "--justify-content": "flex-end", "--gap": "12px" }}
                        >
                            {record.waitingReason && (
                                <Text color="text-muted" variant="small">
                                    {record.waitingReason}
                                </Text>
                            )}
                            <Button type="submit" variant="primary" disabled={!record.canSave}>
                                <Busy isBusy={record.busy}>Save</Busy>
                            </Button>
                        </Row>
                    )}
                    {record.message && (
                        <Text role="status" color="text-primary">
                            {record.message}
                        </Text>
                    )}
                    {record.error && (
                        <Text role="alert" color="text-warning">
                            {record.error}
                        </Text>
                    )}
                </Column>
            )}
        </Record>
    );
}
