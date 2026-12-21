import type { MetadataOwner, ReviewKind, ReviewNode } from "@/utils/reviewTree";

/** A reviewable record together with the node it hangs from in the review tree. */
export interface ReviewRecord {
    node: ReviewNode;
    parent?: ReviewNode;
}

/** A record plus everything attached to it (e.g. a theme and its entries), shown as one card. */
export interface ReviewBlock {
    key: string;
    title?: string;
    records: Array<ReviewRecord>;
}

export type AssociationKind = "series" | "studio";

export interface ReviewAssociationItem {
    association: ReviewNode;
    draft?: ReviewNode;
    resources: Array<ReviewNode>;
}

interface StageDefinition {
    key: string;
    label: string;
    groups: Array<{
        label: string;
        kinds: Array<ReviewKind>;
        /** For synonyms and resources: which owners belong in this group. */
        owners?: Array<MetadataOwner>;
    }>;
}

const stageDefinitions: Array<StageDefinition> = [
    {
        key: "anime",
        label: "Anime",
        groups: [
            { label: "Anime details", kinds: ["anime"] },
            { label: "Synonyms", kinds: ["synonym"], owners: ["anime"] },
            { label: "Resources", kinds: ["resource"], owners: ["anime"] },
        ],
    },
    {
        key: "songs",
        label: "Songs & artists",
        groups: [
            { label: "Songs", kinds: ["song"] },
            { label: "Artists", kinds: ["artist", "member"] },
            { label: "Song staff", kinds: ["songStaff"] },
            { label: "Artist members", kinds: ["artistMember"] },
            { label: "Song resources", kinds: ["resource"], owners: ["song"] },
            { label: "Artist resources & synonyms", kinds: ["resource", "synonym"], owners: ["artist"] },
        ],
    },
    {
        key: "themes",
        label: "Themes & entries",
        groups: [
            { label: "Groups", kinds: ["group"] },
            { label: "Themes", kinds: ["theme"] },
            { label: "Entries", kinds: ["entry"] },
            { label: "Theme staff", kinds: ["themeStaff"] },
            { label: "Entry resources", kinds: ["resource"], owners: ["entry"] },
        ],
    },
    {
        key: "series",
        label: "Series",
        groups: [
            { label: "Series", kinds: ["series"] },
            { label: "Series associations", kinds: ["animeSeries"] },
        ],
    },
    {
        key: "studios",
        label: "Studios",
        groups: [
            { label: "Studios", kinds: ["studio"] },
            { label: "Studio associations", kinds: ["animeStudio"] },
            { label: "Studio resources", kinds: ["resource"], owners: ["studio"] },
        ],
    },
];

const artistStageDefinitions: Array<StageDefinition> = [
    {
        key: "artist",
        label: "Artist",
        groups: [{ label: "Artist details", kinds: ["artist"] }],
    },
    {
        key: "members",
        label: "Members",
        groups: [
            { label: "Members", kinds: ["artistMember"] },
            { label: "New artists", kinds: ["member"] },
        ],
    },
];

function collectRecords(node: ReviewNode, parent?: ReviewNode): Array<ReviewRecord> {
    const self = node.kind ? [{ node, parent }] : [];
    return [...self, ...node.children.flatMap((child) => collectRecords(child, node))];
}

/** Attached records are rendered inside their parent's block instead of on their own. */
function isAttachedRecord({ node, parent }: ReviewRecord) {
    const isEntryOfTheme = (node.kind === "entry" || node.kind === "themeStaff") && parent?.kind === "theme";
    const isMetadataOfRecord = !!node.metadataOwner && !!parent?.kind && parent.kind !== "anime";
    return isEntryOfTheme || isMetadataOfRecord;
}

function withAttachedRecords(record: ReviewRecord, records: Array<ReviewRecord>): Array<ReviewRecord> {
    const attached = records.filter((child) => isAttachedRecord(child) && child.parent?.key === record.node.key);
    return [record, ...attached.flatMap((child) => withAttachedRecords(child, records))];
}

function belongsToGroup(node: ReviewNode, group: StageDefinition["groups"][number]) {
    const kindMatches = group.kinds.some((kind) => kind === node.kind);
    const ownerMatches = !node.metadataOwner || !!group.owners?.includes(node.metadataOwner);
    return kindMatches && ownerMatches;
}

function groupIntoBlocks(items: Array<ReviewRecord>, records: Array<ReviewRecord>): Array<ReviewBlock> {
    const blocks = new Map<string, ReviewBlock>();

    for (const record of items) {
        // Entries of a theme that isn't part of the submission are grouped under that theme's title.
        const context =
            (record.node.kind === "entry" || record.node.kind === "themeStaff") && !record.parent?.kind
                ? record.parent
                : undefined;
        const key = context?.key ?? record.node.key;
        const block = blocks.get(key) ?? { key, title: context?.title, records: [] };
        block.records.push(...withAttachedRecords(record, records));
        blocks.set(key, block);
    }

    return [...blocks.values()];
}

export function getReviewStages(root: ReviewNode) {
    const records = collectRecords(root);

    return (root.kind === "artist" ? artistStageDefinitions : stageDefinitions)
        .map((stage) => {
            const groups = stage.groups
                .map((group) => ({
                    label: group.label,
                    blocks: groupIntoBlocks(
                        records.filter((record) => !isAttachedRecord(record) && belongsToGroup(record.node, group)),
                        records,
                    ),
                }))
                .filter((group) => group.blocks.length > 0);
            const count = groups.reduce(
                (total, group) => total + group.blocks.reduce((sum, block) => sum + block.records.length, 0),
                0,
            );
            return { ...stage, groups, count };
        })
        .filter((stage) => stage.groups.length > 0);
}

export type ReviewStage = ReturnType<typeof getReviewStages>[number];

export function getStageRecords(stage: ReviewStage) {
    return stage.groups.flatMap((group) => group.blocks.flatMap((block) => block.records));
}

/**
 * Pairs each anime ↔ series/studio link with its drafted entity and, for studios, the
 * resources that belong to that studio. Resources that match no link are returned separately.
 */
export function getAssociationItems(stage: ReviewStage, kind: AssociationKind) {
    const records = getStageRecords(stage);
    const associationKind: ReviewKind = kind === "series" ? "animeSeries" : "animeStudio";
    const claimedResources = new Set<string>();
    const items: Array<ReviewAssociationItem> = [];

    for (const { node } of records) {
        if (node.kind !== associationKind) continue;

        const field = node.fields[0];
        const draft = records.find((record) => record.node.key === `draft:${kind}:${field.draftChoice?.id}`)?.node;
        const linkedId = field.resolvedChoice?.id ?? field.proposedChoice?.id ?? field.currentChoice?.id;
        const resources =
            kind === "studio"
                ? records
                      .filter(
                          ({ node: resource, parent }) =>
                              resource.metadataOwner === "studio" &&
                              !claimedResources.has(resource.key) &&
                              ((!!draft && parent?.key === draft.key) ||
                                  (linkedId !== undefined && resource.metadataOwnerId === linkedId)),
                      )
                      .map((record) => record.node)
                : [];

        resources.forEach((resource) => claimedResources.add(resource.key));
        items.push({ association: node, draft, resources });
    }

    const unattachedResources = records.filter(({ node }) => node.metadataOwner && !claimedResources.has(node.key));

    return { items, unattachedResources };
}
