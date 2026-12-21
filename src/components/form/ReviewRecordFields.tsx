import styled from "styled-components";

import { Column } from "@/components/box/Flex";
import { ReviewRecordForm } from "@/components/form/ReviewRecordForm";
import { ReviewEntityPicker } from "@/components/picker/ReviewEntityPicker";
import {
    getReviewEntityChoice,
    type ReviewField,
    type ReviewNode,
    type ReviewSelections,
    type ReviewValues,
} from "@/utils/reviewTree";

const Fields = styled.fieldset`
    display: flex;
    flex-direction: column;
    gap: 16px;
    min-width: 0;
    border: 0;
    margin: 0;
    padding: 0;
`;

const EntityFields = styled.div`
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
    gap: 16px;
`;

interface ReviewRecordFieldsProps {
    node: ReviewNode;
    values: ReviewValues;
    edits?: ReviewValues;
    selections?: ReviewSelections;
    /** Renders the "current data" side: always read-only and never falls back to draft choices. */
    current?: boolean;
    readOnly?: boolean;
    disabled?: boolean;
    onChange: (changes: ReviewValues, selections?: ReviewSelections) => void;
}

/** A record's form fields plus an entity picker for each of its relations. */
export function ReviewRecordFields({
    node,
    values,
    edits = {},
    selections = {},
    current = false,
    readOnly = false,
    disabled = false,
    onChange,
}: ReviewRecordFieldsProps) {
    const relations = node.fields.filter((field) => field.relation);

    function renderPicker(field: ReviewField) {
        const edited = current || Object.hasOwn(edits, field.path);
        return (
            <ReviewEntityPicker
                key={field.path}
                field={field}
                value={getReviewEntityChoice(field, values[field.path], selections[field.path], edited)}
                readOnly={readOnly || current}
                onChange={(choice) => onChange({ [field.path]: choice?.id ?? null }, { [field.path]: choice })}
            />
        );
    }

    const form = (
        <ReviewRecordForm
            node={node}
            values={values}
            onChange={onChange}
            formId={`${node.key}-${current ? "current" : "proposed"}`}
        />
    );

    // Song staff: the song comes first, then artist/member side by side, then the credit fields.
    if (node.kind === "songStaff" || node.kind === "artistMember" || node.kind === "themeStaff") {
        const song = relations.find((field) => field.path === "songId");
        const others = relations.filter((field) => field.path !== "songId");
        return (
            <Fields disabled={current || readOnly || disabled}>
                {song && renderPicker(song)}
                <EntityFields>{others.map(renderPicker)}</EntityFields>
                {form}
            </Fields>
        );
    }

    return (
        <Fields disabled={current || readOnly || disabled}>
            {form}
            {relations.length > 0 && <Column style={{ "--gap": "16px" }}>{relations.map(renderPicker)}</Column>}
        </Fields>
    );
}
