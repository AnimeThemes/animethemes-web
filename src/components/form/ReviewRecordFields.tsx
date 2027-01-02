import type { ReactNode } from "react";
import styled from "styled-components";

import { Column } from "@/components/box/Flex";
import { ReviewRecordForm } from "@/components/form/ReviewRecordForm";
import { ReviewEntityPicker } from "@/components/picker/ReviewEntityPicker";
import {
    getReviewEntityChoice,
    type ReviewField,
    type ReviewPanel,
    type ReviewRecord,
    type ReviewSelections,
    type ReviewValues,
} from "@/utils/submissionReview";

const StyledFields = styled.fieldset`
    display: flex;
    flex-direction: column;
    gap: 16px;
    min-width: 0;
    border: 0;
    margin: 0;
    padding: 0;
`;

const StyledEntityFields = styled.div`
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
    gap: 16px;
`;

interface ReviewRecordFieldsProps {
    record: ReviewRecord;
    values: ReviewValues;
    edits?: ReviewValues;
    selections?: ReviewSelections;
    current?: boolean;
    readOnly?: boolean;
    disabled?: boolean;
    onChange: (changes: ReviewValues, selections?: ReviewSelections) => void;
    wrapRelationCard?: (panel: ReviewPanel, card: ReactNode) => ReactNode;
}

export function ReviewRecordFields({
    record,
    values,
    edits = {},
    selections = {},
    current = false,
    readOnly = false,
    disabled = false,
    onChange,
    wrapRelationCard,
}: ReviewRecordFieldsProps) {
    const relations = record.fields.filter((field) => field.relation);

    function renderPicker(field: ReviewField) {
        const edited = current || Object.hasOwn(edits, field.path);
        const panel = record.panels?.[field.path];
        return (
            <ReviewEntityPicker
                key={field.path}
                field={field}
                value={getReviewEntityChoice(field, values[field.path], selections[field.path], edited)}
                readOnly={readOnly || current}
                wrapSelectedCard={panel && wrapRelationCard ? (card) => wrapRelationCard(panel, card) : undefined}
                onChange={(choice) => onChange({ [field.path]: choice?.id ?? null }, { [field.path]: choice })}
            />
        );
    }

    const form = (
        <StyledFields disabled={current || readOnly}>
            <ReviewRecordForm
                record={record}
                values={values}
                onChange={onChange}
                formId={`${record.key}-${current ? "current" : "proposed"}`}
            />
        </StyledFields>
    );

    if (record.kind === "songStaff" || record.kind === "artistMember" || record.kind === "themeStaff") {
        const song = relations.find((field) => field.path === "songId");
        const others = relations.filter((field) => field.path !== "songId");
        return (
            <StyledFields disabled={disabled}>
                {song && renderPicker(song)}
                <StyledEntityFields>{others.map(renderPicker)}</StyledEntityFields>
                {form}
            </StyledFields>
        );
    }

    return (
        <StyledFields disabled={disabled}>
            {form}
            {relations.length > 0 && <Column style={{ "--gap": "16px" }}>{relations.map(renderPicker)}</Column>}
        </StyledFields>
    );
}
