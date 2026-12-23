import { useRef, useState } from "react";

import { Toast } from "@/components/toast/Toast";
import { useToasts } from "@/context/toastContext";
import type { SubmissionChangeStatus } from "@/graphql/generated/graphql";
import { deleteSubmissionChange, reviewSubmissionChange, saveContent, type SaveOperation } from "@/lib/client/content";
import { toThemeSlug } from "@/utils/createSlug";
import { getErrorMessage } from "@/utils/errorHandling";
import {
    getReviewEntityChoice,
    initialValue,
    normalValue,
    type ReviewKind,
    type ReviewRecord,
    type ReviewSelections,
    type ReviewValue,
    type ReviewValues,
} from "@/utils/submissionReview";

export interface ReviewSaveProps {
    readOnly: boolean;
    submissionId?: number;
    onBeforeSave: () => Promise<void>;
    onSaved: () => Promise<unknown>;
    onDeleted?: () => Promise<unknown>;
}

export interface ReviewRecordProps extends ReviewSaveProps {
    record: ReviewRecord;
}

const saveOperations: Record<ReviewKind, SaveOperation> = {
    anime: "saveAnime",
    theme: "saveTheme",
    entry: "saveEntry",
    song: "saveSong",
    group: "saveThemeGroup",
    artist: "saveArtist",
    member: "saveArtist",
    songStaff: "saveSongStaff",
    series: "saveSeries",
    studio: "saveStudio",
    animeSeries: "saveAnimeSeries",
    animeStudio: "saveAnimeStudio",
    resource: "saveResource",
    synonym: "saveSynonym",
    artistMember: "saveArtistMember",
    themeStaff: "saveThemeStaff",
};

function buildInput(record: ReviewRecord, values: ReviewValues) {
    const input: Record<string, ReviewValue | ReviewValues> = {};

    for (const field of record.fields) {
        const value = normalValue(values[field.path]);
        const unchanged = record.publishedId !== undefined ? value === normalValue(field.current) : value === null;
        if (unchanged) continue;

        const [key, nested] = field.path.split(".");
        if (nested) {
            input[key] = { ...(input[key] as ReviewValues | undefined), [nested]: value };
        } else {
            input[key] = value;
        }
    }

    return { ...record.createInput, ...input };
}

function buildDraftInput(record: ReviewRecord, values: ReviewValues, edits: ReviewValues, submissionId: number) {
    const partial = !!record.root;
    const input: Record<string, ReviewValue | ReviewValues> = {};

    for (const field of record.fields) {
        const edited = Object.hasOwn(edits, field.path);
        if (partial && !edited) continue;

        if (field.relation) {
            const draftPath = field.path.replace(/Id$/, "SubmissionId");
            const keepsDraft = !!field.draftChoice && !edited;

            input[field.path] = keepsDraft ? (field.proposedChoice?.id ?? null) : normalValue(values[field.path]);
            input[draftPath] = keepsDraft ? field.draftChoice!.id : null;
            continue;
        }

        const [key, nested] = field.path.split(".");
        const value = normalValue(values[field.path]);
        if (nested) {
            input[key] = { ...(input[key] as ReviewValues | undefined), [nested]: value };
        } else {
            input[key] = value;
        }
    }

    return { ...input, ...record.draftInput, submissionId };
}

export function useReviewRecord({
    record,
    readOnly,
    submissionId,
    onBeforeSave,
    onSaved,
    onDeleted,
}: ReviewRecordProps) {
    const [edits, setEdits] = useState<ReviewValues>({});
    const [selections, setSelections] = useState<ReviewSelections>({});
    const [busy, setBusy] = useState(false);
    const { dispatchToast } = useToasts();
    const [error, setError] = useState<string>();
    const saving = useRef(false);

    const isEdited = (path: string) => Object.hasOwn(edits, path);

    const isDraft = submissionId !== undefined;
    const isNew = record.publishedId === undefined;
    const pending = !record.status || record.status === "PENDING";
    const accepted = record.status === "ACCEPTED" || record.status === "PARTIALLY_ACCEPTED";
    const showsCurrent = accepted && !isNew && !readOnly && !isDraft;

    const currentValues = Object.fromEntries(record.fields.map((field) => [field.path, field.current]));
    const values = Object.fromEntries(
        record.fields.map((field) => {
            if (isEdited(field.path)) return [field.path, edits[field.path]];
            if (showsCurrent) return [field.path, field.current];
            return [field.path, initialValue(field)];
        }),
    );
    const edited = record.fields.some((field) => normalValue(values[field.path]) !== normalValue(initialValue(field)));
    const dirty = isDraft
        ? record.fields.some(
              (field) => isEdited(field.path) && normalValue(edits[field.path]) !== normalValue(initialValue(field)),
          )
        : isNew || record.fields.some((field) => normalValue(values[field.path]) !== normalValue(field.current));
    const missingRequired = record.fields.some(
        (field) =>
            field.required &&
            normalValue(values[field.path]) === null &&
            !(isDraft && field.draftChoice && !isEdited(field.path)),
    );
    const pendingDrafts = record.fields.filter((field) => field.pendingDraft && !isEdited(field.path));
    const waitingReason = isDraft
        ? undefined
        : (record.blockedReason ??
          (pendingDrafts.length > 0
              ? `Save or select the related records first: ${pendingDrafts.map((field) => field.label).join(", ")}.`
              : undefined));
    const canSave =
        !readOnly &&
        !busy &&
        !waitingReason &&
        !missingRequired &&
        dirty &&
        (!isDraft || (pending && !!record.draftInput));
    const canDelete = isDraft && !readOnly && !busy && pending && !record.root && record.changeId !== undefined;
    const canReview = !isDraft && !readOnly && !busy && !!record.review && !accepted;
    const canAccept = canReview && !isNew && !dirty;

    function withThemeSlug(changes: ReviewValues, nextSelections: ReviewSelections): ReviewValues {
        const groupField = record.fields.find((field) => field.path === "groupId");
        if (!groupField || !("type" in changes || "sequence" in changes || "groupId" in changes)) return changes;

        const next = { ...values, ...changes };
        const group = getReviewEntityChoice(
            groupField,
            next.groupId,
            nextSelections.groupId,
            isEdited("groupId") || Object.hasOwn(changes, "groupId"),
        );
        const groupSlug =
            group?.slug ?? (group && !group.draft ? record.themeGroupSlugs?.[group.id] : record.pendingThemeGroupSlug);
        if (group && groupSlug == null) return changes;

        return {
            ...changes,
            slug: toThemeSlug({
                type: typeof next.type === "string" ? next.type : null,
                sequence: typeof next.sequence === "number" ? next.sequence : null,
                group: group && groupSlug ? { slug: groupSlug } : null,
            }),
        };
    }

    function update(changes: ReviewValues, selected?: ReviewSelections) {
        if (readOnly || saving.current) return;

        let changed = selected
            ? { ...changes }
            : Object.fromEntries(
                  Object.entries(changes).filter(([path, value]) => normalValue(value) !== normalValue(values[path])),
              );
        const nextSelections = { ...selections, ...selected };

        if (record.kind === "songStaff" && changed.memberId === null) {
            changed.memberAlias = null;
            changed.memberAs = null;
        }
        changed = withThemeSlug(changed, nextSelections);

        setEdits((previous) => ({ ...previous, ...changed }));
        if (selected) setSelections(nextSelections);
        setError(undefined);
    }

    async function save() {
        if (!canSave || saving.current) return;

        saving.current = true;
        setBusy(true);
        setError(undefined);
        try {
            await onBeforeSave();
            if (isDraft) {
                await saveContent(
                    saveOperations[record.kind],
                    undefined,
                    buildDraftInput(record, values, edits, submissionId),
                );
            } else {
                await saveContent(saveOperations[record.kind], record.publishedId, {
                    ...buildInput(record, values),
                    ...(record.review ? { review: { id: record.review.id, edited } } : {}),
                });
            }
            await onSaved();
            setEdits({});
            setSelections({});
            dispatchToast(`review-${record.key}`, <Toast>{record.title} saved.</Toast>);
        } catch (error) {
            setError(getErrorMessage(error, "Unable to save the record."));
        } finally {
            saving.current = false;
            setBusy(false);
        }
    }

    async function remove() {
        if (!canDelete || saving.current || record.changeId === undefined) return;

        saving.current = true;
        setBusy(true);
        setError(undefined);
        try {
            await onBeforeSave();
            await deleteSubmissionChange(record.changeId);
            dispatchToast(`review-delete-${record.key}`, <Toast>{record.title} removed.</Toast>);
            await onDeleted?.();
        } catch (error) {
            setError(getErrorMessage(error, "Unable to remove the change."));
        } finally {
            saving.current = false;
            setBusy(false);
        }
    }

    async function review(status: SubmissionChangeStatus) {
        if (!canReview || saving.current || !record.review) return;

        saving.current = true;
        setBusy(true);
        setError(undefined);
        try {
            await onBeforeSave();
            await reviewSubmissionChange({ ...record.review, status });
            await onSaved();
        } catch (error) {
            setError(getErrorMessage(error, "Unable to review the change."));
        } finally {
            saving.current = false;
            setBusy(false);
        }
    }

    return {
        currentValues,
        values,
        edits,
        selections,
        isNew,
        dirty,
        reviewed: !pending,
        busy,
        error,
        waitingReason,
        missingRequired,
        canSave,
        canDelete,
        canReview,
        canAccept,
        update,
        save,
        remove,
        review,
    };
}

export type ReviewRecordState = ReturnType<typeof useReviewRecord>;
