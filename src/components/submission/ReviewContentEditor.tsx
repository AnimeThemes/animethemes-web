import { type SubmitEvent, useState } from "react";
import styled from "styled-components";

import { useApolloClient } from "@apollo/client/react";
import { faMagnifyingGlass } from "@fortawesome/free-solid-svg-icons";

import { Column, Row } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { type ContentSaveOperation, saveContentRecord } from "@/components/form/animeUpserts";
import { NumberInput } from "@/components/form/NumberInput";
import { Icon } from "@/components/icon/Icon";
import { EntitySearchModal } from "@/components/modal/EntitySearchModal";
import {
    hasProposedValue,
    initialValue,
    type ReviewField,
    type ReviewNode,
    type ReviewValue,
} from "@/components/submission/reviewEditorData";
import { ReviewRecordForm, type ReviewValues } from "@/components/submission/ReviewRecordForm";
import { Text } from "@/components/text/Text";
import { Busy } from "@/components/utils/Busy";
import { graphql } from "@/graphql/generated";
import theme from "@/theme";
import { toThemeSlug } from "@/utils/createSlug";

const reviewEntitySearchQuery = graphql(`
    query ReviewEntitySearch(
        $search: String!
        $song: Boolean! = false
        $group: Boolean! = false
        $artist: Boolean! = false
        $series: Boolean! = false
        $studio: Boolean! = false
    ) {
        search(search: $search) {
            songs @include(if: $song) {
                data {
                    id
                    title {
                        romaji
                        native
                    }
                }
            }
            groups @include(if: $group) {
                data {
                    id
                    name
                    slug
                }
            }
            artists @include(if: $artist) {
                data {
                    id
                    name {
                        main
                    }
                }
            }
            series @include(if: $series) {
                data {
                    id
                    title {
                        romaji
                    }
                }
            }
            studios @include(if: $studio) {
                data {
                    id
                    name
                }
            }
        }
    }
`);

const ReviewGroup = styled.section`
    border: 1px solid color-mix(in srgb, ${theme.colors.text} 15%, transparent);
    border-radius: 8px;
    min-width: 0;
    > * + * {
        border-top: 1px solid color-mix(in srgb, ${theme.colors.text} 12%, transparent);
    }
`;

const RecordSurface = styled.div`
    padding: 20px;
    min-width: 0;

    @media (max-width: 600px) {
        padding: 14px;
    }
`;

const ComparisonScroll = styled.div`
    overflow-x: auto;
`;

const ComparisonTable = styled.table`
    width: 100%;
    min-width: 420px;
    table-layout: fixed;
    border-collapse: collapse;

    th,
    td {
        padding: 10px 12px;
        text-align: left;
        vertical-align: top;
        overflow-wrap: anywhere;
        border-bottom: 1px solid color-mix(in srgb, ${theme.colors.text} 9%, transparent);
    }

    thead th {
        color: ${theme.colors["text-muted"]};
        font-size: 0.8rem;
        font-weight: 600;
    }

    th:first-child {
        width: 24%;
    }
    tbody th {
        font-weight: 600;
    }

    td {
        white-space: pre-wrap;
        line-height: 1.5;
    }

    tbody tr:last-child > * {
        border-bottom: 0;
    }
`;

const reviewOperations: Record<NonNullable<ReviewNode["kind"]>, ContentSaveOperation> = {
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
};

function display(value: ReviewValue) {
    if (value === null || value === "")
        return (
            <Text italics color="text-muted">
                Empty
            </Text>
        );
    if (typeof value === "boolean") return value ? "Yes" : "No";
    return value;
}

function normalValue(value: ReviewValue) {
    return typeof value === "string" ? value.trim() || null : value;
}

function buildInput(node: ReviewNode, values: ReviewValues) {
    const fields: Record<string, ReviewValue | ReviewValues> = {};
    for (const field of node.fields) {
        const value = normalValue(values[field.path]);
        if (node.publishedId !== undefined ? value === normalValue(field.current) : value === null) continue;

        const [key, nested] = field.path.split(".");
        if (nested) {
            const object = (fields[key] ?? {}) as ReviewValues;
            object[nested] = value;
            fields[key] = object;
        } else {
            fields[key] = value;
        }
    }
    return { ...node.parentInput, ...fields };
}

interface FieldProps {
    field: ReviewField;
    value: ReviewValue;
    disabled: boolean;
    onChange: (value: ReviewValue, slug?: string) => void;
}

interface RelationChoice {
    id: number;
    label: string;
    slug?: string;
}

function RelationInput({ field, value, disabled, onChange }: FieldProps) {
    const client = useApolloClient();
    const [searching, setSearching] = useState(false);
    const [selected, setSelected] = useState<RelationChoice>();
    const currentLabel =
        selected?.id === value
            ? selected.label
            : field.proposed === value
              ? field.proposedLabel
              : field.resolvedValue === value && value !== null
                ? field.proposedLabel
                : field.current === value
                  ? field.currentLabel
                  : undefined;

    async function search(term: string): Promise<Array<RelationChoice>> {
        const { data } = await client.query({
            query: reviewEntitySearchQuery,
            variables: {
                search: term,
                song: field.relation === "song",
                group: field.relation === "group",
                artist: field.relation === "artist",
                series: field.relation === "series",
                studio: field.relation === "studio",
            },
            fetchPolicy: "no-cache",
        });
        const results = data?.search;
        switch (field.relation) {
            case "song":
                return (results?.songs?.data ?? []).map((item) => ({
                    id: item.id,
                    label: item.title.romaji || item.title.native || "Untitled",
                }));
            case "group":
                return (results?.groups?.data ?? []).map((item) => ({ id: item.id, label: item.name, slug: item.slug }));
            case "artist":
                return (results?.artists?.data ?? []).map((item) => ({ id: item.id, label: item.name.main }));
            case "series":
                return (results?.series?.data ?? []).map((item) => ({ id: item.id, label: item.title.romaji }));
            case "studio":
                return (results?.studios?.data ?? []).map((item) => ({ id: item.id, label: item.name }));
            default:
                return [];
        }
    }

    return (
        <Column style={{ "--gap": "6px" }}>
            <Row style={{ "--gap": "6px", "--align-items": "center" }}>
                <NumberInput
                    style={{ flex: 1, minWidth: 0 }}
                    value={typeof value === "number" ? value : null}
                    onChange={onChange}
                    inputProps={{ "aria-label": field.label, min: 1, required: field.required, disabled }}
                />
                <Button
                    type="button"
                    isCircle
                    title={`Search ${field.label}`}
                    disabled={disabled}
                    onClick={() => setSearching(true)}
                >
                    <Icon icon={faMagnifyingGlass} />
                </Button>
            </Row>
            {currentLabel && (
                <Text variant="small" color="text-muted" wrapAnywhere>
                    {currentLabel}
                </Text>
            )}
            {field.pendingDraft && value == null && (
                <Text variant="small" color="text-muted">
                    {field.proposedLabel}. Save its draft first, or select an existing record.
                </Text>
            )}
            {searching && (
                <EntitySearchModal
                    title={`Search ${field.label}`}
                    search={search}
                    getKey={(item) => item.id}
                    getLabel={(item) => item.label}
                    renderResult={(item) => (
                        <Text>
                            {item.label} (#{item.id})
                        </Text>
                    )}
                    onSelect={(item) => {
                        setSelected(item);
                        onChange(item.id, item.slug);
                        setSearching(false);
                    }}
                    onClose={() => setSearching(false)}
                />
            )}
        </Column>
    );
}

interface ReviewEditorProps {
    node: ReviewNode;
    readOnly: boolean;
    onBeforeSave: () => Promise<void>;
    onSaved: (key: string, id: number, values: ReviewValues) => Promise<void>;
}

function collectRecords(node: ReviewNode, parent?: string): Array<{ node: ReviewNode; parent?: string }> {
    return [
        ...(node.kind ? [{ node, parent }] : []),
        ...node.children.flatMap((child) => collectRecords(child, node.title)),
    ];
}

export function ReviewContentEditor({ node, ...props }: ReviewEditorProps) {
    return (
        <Column style={{ "--gap": "20px" }}>
            <ReviewGroup>
                <RecordEditor node={node} {...props} />
            </ReviewGroup>
            {node.children.map((branch) => (
                <ReviewGroup key={branch.key}>
                    {!branch.kind && (
                        <RecordSurface>
                            <Text variant="h2">{branch.title}</Text>
                        </RecordSurface>
                    )}
                    {collectRecords(branch).map(({ node: record, parent }) => (
                        <RecordEditor key={record.key} node={record} parent={parent} {...props} />
                    ))}
                </ReviewGroup>
            ))}
        </Column>
    );
}

function RecordEditor({ node, parent, readOnly, onBeforeSave, onSaved }: ReviewEditorProps & { parent?: string }) {
    const [edits, setEdits] = useState<ReviewValues>({});
    const [showAll, setShowAll] = useState(false);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState<string>();
    const [error, setError] = useState<string>();
    const [selectedGroupSlugs, setSelectedGroupSlugs] = useState<Record<number, string>>({});
    const client = useApolloClient();
    const values = Object.fromEntries(
        node.fields.map((field) => [
            field.path,
            Object.hasOwn(edits, field.path) ? edits[field.path] : initialValue(field),
        ]),
    );
    const isNew = node.publishedId === undefined;
    const fields = node.fields.filter(hasProposedValue);
    const missingDraft = node.fields.some((field) => field.pendingDraft && !Object.hasOwn(edits, field.path));
    const missingRequired = node.fields.some((field) => field.required && normalValue(values[field.path]) === null);
    const dirty = isNew || node.fields.some((field) => normalValue(values[field.path]) !== normalValue(field.current));
    const canSave = !readOnly && !busy && !node.blockedReason && !missingDraft && !missingRequired && dirty;

    function updatedThemeSlug(changes: ReviewValues, selectedSlug?: string) {
        const next = { ...values, ...changes };
        const groupId = next.groupId;
        let groupSlug: string | null | undefined = null;

        if (typeof groupId === "number") {
            groupSlug = selectedSlug ?? selectedGroupSlugs[groupId] ?? node.themeGroupSlugs?.[groupId];
            if (groupSlug === undefined) return undefined;
        } else if (!Object.hasOwn(changes, "groupId") && !Object.hasOwn(edits, "groupId")) {
            groupSlug = node.pendingThemeGroupSlug;
        }

        return toThemeSlug({
            type: typeof next.type === "string" ? next.type : null,
            sequence: typeof next.sequence === "number" ? next.sequence : null,
            group: groupSlug ? { slug: groupSlug } : null,
        });
    }

    function updateValues(changes: ReviewValues) {
        const changed = Object.fromEntries(
            Object.entries(changes).filter(([path, value]) => normalValue(value) !== normalValue(values[path])),
        );

        if (node.kind === "theme" && ("type" in changed || "sequence" in changed)) {
            const slug = updatedThemeSlug(changed);
            if (slug !== undefined) changed.slug = slug;
        }

        setEdits((current) => ({ ...current, ...changed }));
        setMessage(undefined);
    }

    function updateRelation(field: ReviewField, value: ReviewValue, groupSlug?: string) {
        const changes: ReviewValues = { [field.path]: value };
        if (node.kind === "theme" && field.path === "groupId") {
            if (typeof value === "number" && groupSlug !== undefined) {
                setSelectedGroupSlugs((previous) => ({ ...previous, [value]: groupSlug }));
            }
            const slug = updatedThemeSlug(changes, groupSlug);
            if (slug !== undefined) changes.slug = slug;
        }
        setEdits((current) => ({ ...current, ...changes }));
        setMessage(undefined);
    }

    async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        if (!canSave) return;

        setBusy(true);
        setError(undefined);
        setMessage(undefined);
        try {
            await onBeforeSave();
            const id = await saveContentRecord(
                client,
                reviewOperations[node.kind!],
                node.publishedId,
                buildInput(node, values),
            );
            await onSaved(
                node.key,
                id,
                Object.fromEntries(Object.entries(values).map(([path, value]) => [path, normalValue(value)])),
            );
            setMessage("Saved to the database.");
        } catch (error) {
            setError(error instanceof Error ? error.message : "Unable to save the record.");
        } finally {
            setBusy(false);
        }
    }

    return (
        <RecordSurface>
            <Column as="form" onSubmit={(event) => void handleSubmit(event)} style={{ "--gap": "16px" }}>
                <Row $wrap style={{ "--justify-content": "space-between", "--align-items": "center", "--gap": "8px" }}>
                    <Column style={{ "--gap": "4px" }}>
                        {parent && (
                            <Text variant="small" color="text-muted" wrapAnywhere>
                                {parent}
                            </Text>
                        )}
                        <Text weight="600" wrapAnywhere>
                            {node.title}
                        </Text>
                        <Text variant="small" color="text-muted">
                            {isNew ? "New record" : `Published #${node.publishedId}`}
                        </Text>
                    </Column>
                    {!readOnly && (
                        <Button type="button" variant="silent" onClick={() => setShowAll(!showAll)}>
                            {showAll ? "Close editor" : "Edit fields"}
                        </Button>
                    )}
                </Row>
                {fields.length ? (
                    <ComparisonScroll>
                        <ComparisonTable>
                            <thead>
                                <tr>
                                    <th scope="col">Field</th>
                                    <th scope="col">Current data</th>
                                    <th scope="col">Proposed data</th>
                                </tr>
                            </thead>
                            <tbody>
                                {fields.map((field) => (
                                    <tr key={field.path}>
                                        <th scope="row">{field.label}</th>
                                        <td>{display(field.currentLabel ?? field.current)}</td>
                                        <td>{display(field.proposedLabel ?? field.proposed)}</td>
                                    </tr>
                                ))}
                            </tbody>
                        </ComparisonTable>
                    </ComparisonScroll>
                ) : (
                    <Text color="text-muted">No fields submitted for this record.</Text>
                )}
                {!readOnly && showAll && (
                    <Column
                        as="fieldset"
                        disabled={busy}
                        style={{ "--gap": "16px", margin: 0, padding: 0, border: 0, minWidth: 0 }}
                    >
                        <ReviewRecordForm node={node} values={values} onChange={updateValues} />
                        {node.fields
                            .filter((field) => field.relation)
                            .map((field) => (
                                <Column key={field.path} style={{ "--gap": "6px" }}>
                                    <Text>{field.label}</Text>
                                    <RelationInput
                                        field={field}
                                        value={values[field.path]}
                                        disabled={busy}
                                        onChange={(value, slug) => updateRelation(field, value, slug)}
                                    />
                                </Column>
                            ))}
                    </Column>
                )}
                {!readOnly && node.blockedReason && (
                    <Text variant="small" color="text-muted">
                        {node.blockedReason}
                    </Text>
                )}
                {!readOnly && missingDraft && !node.blockedReason && (
                    <Text variant="small" color="text-muted">
                        Save the related drafts before saving this record.
                    </Text>
                )}
                {!readOnly && (
                    <Row style={{ "--justify-content": "flex-end" }}>
                        <Button type="submit" variant="primary" disabled={!canSave}>
                            <Busy isBusy={busy}>Save</Busy>
                        </Button>
                    </Row>
                )}
                {message && (
                    <Text role="status" color="text-primary">
                        {message}
                    </Text>
                )}
                {error && (
                    <Text role="alert" color="text-warning">
                        {error}
                    </Text>
                )}
            </Column>
        </RecordSurface>
    );
}
