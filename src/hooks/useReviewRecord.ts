import { useRef, useState } from "react";

import { useApolloClient } from "@apollo/client/react";

import { type ContentSaveOperation, saveContentRecord } from "@/components/form/animeUpserts";
import { toThemeSlug } from "@/utils/createSlug";
import {
    getReviewEntityChoice,
    initialValue,
    normalValue,
    type ReviewKind,
    type ReviewNode,
    type ReviewProgress,
    type ReviewSelections,
    type ReviewValue,
    type ReviewValues,
} from "@/utils/reviewTree";

export interface ReviewSaveProps {
    readOnly: boolean;
    onBeforeSave: () => Promise<void>;
    onSaved: (key: string, id: number, values: ReviewValues) => Promise<void>;
}

export interface ReviewRecordProps extends ReviewSaveProps {
    node: ReviewNode;
    saved?: ReviewProgress[string];
}

const saveOperations: Record<ReviewKind, ContentSaveOperation> = {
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

/**
 * Builds the mutation input. Published records only send changed fields;
 * new records send every non-empty field. Dotted paths become nested objects.
 */
function buildInput(node: ReviewNode, values: ReviewValues) {
    const input: Record<string, ReviewValue | ReviewValues> = {};

    for (const field of node.fields) {
        const value = normalValue(values[field.path]);
        const unchanged = node.publishedId !== undefined ? value === normalValue(field.current) : value === null;
        if (unchanged) continue;

        const [key, nested] = field.path.split(".");
        if (nested) {
            input[key] = { ...(input[key] as ReviewValues | undefined), [nested]: value };
        } else {
            input[key] = value;
        }
    }

    return { ...node.parentInput, ...input };
}

function normalizeValues(values: ReviewValues): ReviewValues {
    return Object.fromEntries(Object.entries(values).map(([path, value]) => [path, normalValue(value)]));
}

export function useReviewRecord({ node, saved, readOnly, onBeforeSave, onSaved }: ReviewRecordProps) {
    const [edits, setEdits] = useState<ReviewValues>({});
    const [selections, setSelections] = useState<ReviewSelections>({});
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState<string>();
    const [error, setError] = useState<string>();
    const saving = useRef(false);
    const client = useApolloClient();

    const isEdited = (path: string) => Object.hasOwn(edits, path);

    // The record was saved in this session and nothing changed it since.
    const savedMatches =
        !!saved &&
        saved.id === node.publishedId &&
        node.fields.every((field) => normalValue(saved.values[field.path] ?? null) === normalValue(field.current));

    const currentValues = Object.fromEntries(node.fields.map((field) => [field.path, field.current]));
    const values = Object.fromEntries(
        node.fields.map((field) => {
            if (isEdited(field.path)) return [field.path, edits[field.path]];
            if (savedMatches && !readOnly) return [field.path, saved.values[field.path] ?? null];
            return [field.path, initialValue(field)];
        }),
    );

    const isNew = node.publishedId === undefined;
    const dirty = isNew || node.fields.some((field) => normalValue(values[field.path]) !== normalValue(field.current));
    const missingRequired = node.fields.some((field) => field.required && normalValue(values[field.path]) === null);
    const pendingDrafts = node.fields.filter((field) => field.pendingDraft && !savedMatches && !isEdited(field.path));
    const waitingReason =
        node.blockedReason ??
        (pendingDrafts.length > 0
            ? `Save or select the related records first: ${pendingDrafts.map((field) => field.label).join(", ")}.`
            : undefined);
    const canSave = !readOnly && !busy && !waitingReason && !missingRequired && dirty;

    /** Keeps a theme's slug in sync with its type, sequence and group. */
    function withThemeSlug(changes: ReviewValues, nextSelections: ReviewSelections): ReviewValues {
        const groupField = node.fields.find((field) => field.path === "groupId");
        if (!groupField || !("type" in changes || "sequence" in changes || "groupId" in changes)) return changes;

        const next = { ...values, ...changes };
        const group = getReviewEntityChoice(
            groupField,
            next.groupId,
            nextSelections.groupId,
            isEdited("groupId") || Object.hasOwn(changes, "groupId"),
        );
        const groupSlug =
            group?.slug ?? (group && !group.draft ? node.themeGroupSlugs?.[group.id] : node.pendingThemeGroupSlug);
        // A group whose slug isn't known yet would produce a wrong slug, so leave it untouched.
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

        // Entity selections always apply; plain field changes only if they change something.
        let changed = selected
            ? { ...changes }
            : Object.fromEntries(
                  Object.entries(changes).filter(([path, value]) => normalValue(value) !== normalValue(values[path])),
              );
        const nextSelections = { ...selections, ...selected };

        if (node.kind === "songStaff" && changed.memberId === null) {
            changed.memberAlias = null;
            changed.memberAs = null;
        }
        changed = withThemeSlug(changed, nextSelections);

        setEdits((previous) => ({ ...previous, ...changed }));
        if (selected) setSelections(nextSelections);
        setMessage(undefined);
        setError(undefined);
    }

    async function save() {
        if (!canSave || saving.current || !node.kind) return;

        saving.current = true;
        setBusy(true);
        setError(undefined);
        setMessage(undefined);
        try {
            await onBeforeSave();
            const id = await saveContentRecord(
                client,
                saveOperations[node.kind],
                node.publishedId,
                buildInput(node, values),
            );
            await onSaved(node.key, id, normalizeValues(values));
            setMessage("Saved to the database.");
        } catch (error) {
            setError(error instanceof Error ? error.message : "Unable to save the record.");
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
        message,
        waitingReason,
        missingRequired,
        canSave,
        update,
        save,
    };
}

export type ReviewRecordState = ReturnType<typeof useReviewRecord>;
