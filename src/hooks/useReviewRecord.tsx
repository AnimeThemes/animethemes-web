import { useRef, useState } from "react";

import { Toast } from "@/components/toast/Toast";
import { useToasts } from "@/context/toastContext";
import { saveContent, type SaveOperation } from "@/lib/client/content";
import { toThemeSlug } from "@/utils/createSlug";
import { getErrorMessage } from "@/utils/errorHandling";
import {
    getReviewEntityChoice,
    initialValue,
    normalValue,
    type ReviewKind,
    type ReviewProgress,
    type ReviewRecord,
    type ReviewSelections,
    type ReviewValue,
    type ReviewValues,
} from "@/utils/submissionReview";

export interface ReviewSaveProps {
    readOnly: boolean;
    onBeforeSave: () => Promise<void>;
    onSaved: (key: string, id: number, values: ReviewValues) => Promise<void>;
}

export interface ReviewRecordProps extends ReviewSaveProps {
    record: ReviewRecord;
    saved?: ReviewProgress[string];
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

function normalizeValues(values: ReviewValues): ReviewValues {
    return Object.fromEntries(Object.entries(values).map(([path, value]) => [path, normalValue(value)]));
}

export function useReviewRecord({ record, saved, readOnly, onBeforeSave, onSaved }: ReviewRecordProps) {
    const [edits, setEdits] = useState<ReviewValues>({});
    const [selections, setSelections] = useState<ReviewSelections>({});
    const [busy, setBusy] = useState(false);
    const { dispatchToast } = useToasts();
    const [error, setError] = useState<string>();
    const saving = useRef(false);

    const isEdited = (path: string) => Object.hasOwn(edits, path);

    const savedMatches =
        !!saved &&
        saved.id === record.publishedId &&
        record.fields.every((field) => normalValue(saved.values[field.path] ?? null) === normalValue(field.current));

    const currentValues = Object.fromEntries(record.fields.map((field) => [field.path, field.current]));
    const values = Object.fromEntries(
        record.fields.map((field) => {
            if (isEdited(field.path)) return [field.path, edits[field.path]];
            if (savedMatches && !readOnly) return [field.path, saved.values[field.path] ?? null];
            return [field.path, initialValue(field)];
        }),
    );

    const isNew = record.publishedId === undefined;
    const dirty =
        isNew || record.fields.some((field) => normalValue(values[field.path]) !== normalValue(field.current));
    const missingRequired = record.fields.some((field) => field.required && normalValue(values[field.path]) === null);
    const pendingDrafts = record.fields.filter((field) => field.pendingDraft && !savedMatches && !isEdited(field.path));
    const waitingReason =
        record.blockedReason ??
        (pendingDrafts.length > 0
            ? `Save or select the related records first: ${pendingDrafts.map((field) => field.label).join(", ")}.`
            : undefined);
    const canSave = !readOnly && !busy && !waitingReason && !missingRequired && dirty;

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
            const id = await saveContent(saveOperations[record.kind], record.publishedId, buildInput(record, values));
            await onSaved(record.key, id, normalizeValues(values));
            dispatchToast(`review-${record.key}`, <Toast>{record.title} saved.</Toast>);
        } catch (error) {
            setError(getErrorMessage(error, "Unable to save the record."));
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
        savedMatches,
        busy,
        error,
        waitingReason,
        missingRequired,
        canSave,
        update,
        save,
    };
}

export type ReviewRecordState = ReturnType<typeof useReviewRecord>;
