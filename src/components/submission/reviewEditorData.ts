import type { AnimeSubmissionReviewQuery } from "@/graphql/generated/graphql";

export type ReviewSubmission = NonNullable<AnimeSubmissionReviewQuery["animeSubmission"]>;
export type ReviewValue = string | number | boolean | null;
export type ReviewProgress = Record<string, { id: number; values: Record<string, ReviewValue> }>;
export type RelationKind = "song" | "group" | "artist" | "series" | "studio";
type ReviewKind =
    | "anime"
    | "theme"
    | "entry"
    | "song"
    | "group"
    | "artist"
    | "member"
    | "songStaff"
    | "series"
    | "studio"
    | "animeSeries"
    | "animeStudio"
    | "resource"
    | "synonym";

export interface ReviewField {
    path: string;
    label: string;
    current: ReviewValue;
    proposed: ReviewValue;
    required?: boolean;
    relation?: RelationKind;
    currentLabel?: string;
    proposedLabel?: string;
    resolvedValue?: ReviewValue;
    pendingDraft?: boolean;
}

export interface ReviewNode {
    key: string;
    title: string;
    kind?: ReviewKind;
    publishedId?: number;
    parentInput?: Record<string, unknown>;
    blockedReason?: string;
    themeGroupSlugs?: Record<number, string>;
    pendingThemeGroupSlug?: string | null;
    fields: Array<ReviewField>;
    children: Array<ReviewNode>;
}

type Reference = { id: number; label: string };
type FieldOptions = Omit<ReviewField, "path" | "label" | "current" | "proposed">;

function field(
    path: string,
    label: string,
    current: ReviewValue | undefined,
    proposed: ReviewValue | undefined,
    options: FieldOptions = {},
): ReviewField {
    return { path, label, current: current ?? null, proposed: proposed ?? null, ...options };
}

function named(value?: { id: number; name: string | null } | null): Reference | null {
    return value ? { id: value.id, label: value.name || "Unnamed" } : null;
}

function titled(
    value?: { id: number; title: { romaji: string | null; native?: string | null } } | null,
): Reference | null {
    return value ? { id: value.id, label: value.title.romaji || value.title.native || "Untitled" } : null;
}

function artistRef(value?: { id: number; name: { main: string | null } } | null): Reference | null {
    return value ? named({ id: value.id, name: value.name.main }) : null;
}

function relation(
    path: string,
    label: string,
    kind: RelationKind,
    current: Reference | null,
    proposed: Reference | null,
    draft?: Reference | null,
    required = false,
    resolved = proposed,
): ReviewField {
    return field(path, label, current?.id, proposed?.id ?? draft?.id, {
        relation: kind,
        required,
        currentLabel: current ? `${current.label} (#${current.id})` : undefined,
        proposedLabel: draft
            ? proposed
                ? `${draft.label} (draft for #${proposed.id})`
                : `New ${kind} · ${draft.label}`
            : proposed
              ? `${proposed.label} (#${proposed.id})`
              : undefined,
        resolvedValue: draft ? (resolved?.id ?? null) : undefined,
        pendingDraft: !!draft && !resolved,
    });
}

export function hasProposedValue(field: ReviewField) {
    return field.proposed !== null;
}

export function initialValue(field: ReviewField): ReviewValue {
    return field.resolvedValue !== undefined ? field.resolvedValue : (field.proposed ?? field.current);
}

type ThemeEdge = ReviewSubmission["themes"][number]["submission"];
type StaffEdge = ReviewSubmission["songStaffs"][number]["submission"];

export function buildReviewTree(submission: ReviewSubmission, progress: ReviewProgress): ReviewNode {
    function savedNode(node: ReviewNode): ReviewNode {
        const saved = progress[node.key];
        if (node.publishedId !== undefined || !saved) return node;
        return {
            ...node,
            publishedId: saved.id,
            fields: node.fields.map((field) => ({
                ...field,
                current: saved.values[field.path] ?? null,
                currentLabel: undefined,
            })),
        };
    }

    function draftKey(kind: string, id: number) {
        return `draft:${kind === "member" ? "artist" : kind}:${id}`;
    }

    function publishedDraft(
        kind: RelationKind,
        published: Reference | null,
        draft: Reference | null,
    ): Reference | null {
        if (published || !draft) return published;
        const saved = progress[draftKey(kind, draft.id)];
        return saved ? { id: saved.id, label: draft.label } : null;
    }

    function draftRelation(
        path: string,
        label: string,
        kind: RelationKind,
        current: Reference | null,
        proposed: Reference | null,
        draft: Reference | null,
        required = false,
    ) {
        return relation(path, label, kind, current, proposed, draft, required, publishedDraft(kind, proposed, draft));
    }

    const current = submission.anime;
    const draft = submission.submission;
    const root = savedNode({
        key: "anime",
        kind: "anime",
        publishedId: current?.id,
        title: current?.title.romaji || draft?.title.romaji || "New anime",
        fields: [
            field("title.romaji", "Romaji title", current?.title.romaji, draft?.title.romaji, { required: true }),
            field("title.english", "English title", current?.title.english, draft?.title.english),
            field("title.native", "Native title", current?.title.native, draft?.title.native),
            field("slug", "Slug", current?.slug, draft?.slug, { required: true }),
            field("year", "Year", current?.year, draft?.year),
            field("season", "Season", current?.season, draft?.season),
            field("format", "Format", current?.format, draft?.format),
            field("synopsis", "Synopsis", current?.synopsis, draft?.synopsis),
        ],
        children: [],
    });
    const animeId = root.publishedId;
    const animeBlocked = animeId === undefined ? "Save the anime first." : undefined;

    const draftNodes = new Map<string, ReviewNode>();
    const themeNodes = new Map<string, ReviewNode>();
    const entryNodes = new Map<string, ReviewNode>();
    const songContexts = new Map<string, ReviewNode>();

    function node(
        parent: ReviewNode,
        kind: ReviewKind,
        edgeId: number,
        publishedId: number | undefined,
        title: string,
        fields: Array<ReviewField>,
        blockedReason = animeBlocked,
        key = `${kind}:${edgeId}`,
    ): ReviewNode {
        const child = savedNode({
            key,
            kind,
            publishedId,
            title,
            fields,
            blockedReason,
            children: [],
        });
        parent.children.push(child);
        return child;
    }

    function context(parent: ReviewNode, key: string, title: string): ReviewNode {
        const child: ReviewNode = { key, title, fields: [], children: [] };
        parent.children.push(child);
        return child;
    }

    function independent(
        parent: ReviewNode,
        kind: ReviewKind,
        edgeId: number,
        draftId: number,
        publishedId: number | undefined,
        title: string,
        fields: Array<ReviewField>,
    ): ReviewNode {
        const identity = `${kind === "member" ? "artist" : kind}:${draftId}`;
        const existing = draftNodes.get(identity);
        if (existing) return existing;
        const child = node(parent, kind, edgeId, publishedId, title, fields, animeBlocked, draftKey(kind, draftId));
        draftNodes.set(identity, child);
        return child;
    }

    function songDraft(
        parent: ReviewNode,
        edgeId: number,
        song: ThemeEdge["song"],
        draft: ThemeEdge["songSubmission"],
    ) {
        if (!draft) return undefined;
        return independent(parent, "song", edgeId, draft.id, song?.id, `Song · ${titled(song ?? draft)?.label}`, [
            field("title.romaji", "Romaji title", song?.title.romaji, draft.title.romaji, { required: !song }),
            field("title.native", "Native title", song?.title.native, draft.title.native, { required: !song }),
        ]);
    }

    function artistDraft(
        parent: ReviewNode,
        kind: "artist" | "member",
        edgeId: number,
        artist: StaffEdge["artist"],
        draft: StaffEdge["artistSubmission"],
    ) {
        if (!draft) return;
        independent(parent, kind, edgeId, draft.id, artist?.id, `Artist · ${artistRef(artist ?? draft)?.label}`, [
            field("name.main", "Name", artist?.name.main, draft.name.main, { required: true }),
            field("name.native", "Native name", artist?.name.native, draft.name.native, { required: !artist }),
            field("slug", "Slug", artist?.slug, draft.slug, { required: true }),
            field("information", "Information", artist?.information, draft.information),
        ]);
    }

    for (const comparison of submission.themes) {
        const theme = comparison.theme;
        const edge = comparison.submission;
        const draft = edge.themeSubmission;
        const child = node(root, "theme", edge.id, theme?.id, `Theme · ${theme?.slug || draft?.slug || "New theme"}`, [
            field("slug", "Slug", theme?.slug, draft?.slug, { required: true }),
            field("type", "Type", theme?.type, draft?.type, { required: true }),
            field("sequence", "Sequence", theme?.sequence, draft?.sequence),
            draftRelation(
                "songId",
                "Song",
                "song",
                titled(theme?.song),
                titled(edge.song),
                titled(edge.songSubmission),
            ),
            draftRelation(
                "groupId",
                "Group",
                "group",
                named(theme?.group),
                named(edge.group),
                named(edge.groupSubmission),
            ),
        ]);
        const savedGroup = edge.groupSubmission && progress[draftKey("group", edge.groupSubmission.id)];
        child.themeGroupSlugs = {
            ...(theme?.group ? { [theme.group.id]: theme.group.slug } : {}),
            ...(edge.group ? { [edge.group.id]: edge.group.slug } : {}),
            ...(savedGroup && typeof savedGroup.values.slug === "string"
                ? { [savedGroup.id]: savedGroup.values.slug }
                : {}),
        };
        child.pendingThemeGroupSlug = edge.groupSubmission?.slug;
        if (child.publishedId === undefined) child.parentInput = { animeId };
        if (theme) themeNodes.set(`published:${theme.id}`, child);
        if (draft) themeNodes.set(`draft:${draft.id}`, child);
        const song = songDraft(child, edge.id, edge.song, edge.songSubmission);
        const relatedSong = edge.song ?? theme?.song;
        if (relatedSong) songContexts.set(`published:${relatedSong.id}`, song ?? child);
        if (edge.songSubmission) songContexts.set(`draft:${edge.songSubmission.id}`, song ?? child);
        if (edge.groupSubmission) {
            const proposed = edge.groupSubmission;
            independent(
                child,
                "group",
                edge.id,
                proposed.id,
                edge.group?.id,
                `Group · ${edge.group?.name || proposed.name || "New group"}`,
                [
                    field("name", "Name", edge.group?.name, proposed.name, { required: true }),
                    field("slug", "Slug", edge.group?.slug, proposed.slug, { required: true }),
                ],
            );
        }
    }

    for (const comparison of submission.entries) {
        const edge = comparison.submission;
        const draft = edge.entrySubmission;
        const entry = comparison.entry;
        const theme = comparison.theme;
        const identity = edge.themeSubmission ? `draft:${edge.themeSubmission.id}` : `published:${theme?.id}`;
        let parent = themeNodes.get(identity);
        if (!parent) {
            parent = context(
                root,
                `theme-context:${identity}`,
                `Theme · ${edge.themeSubmission?.slug || theme?.slug || "Unknown"}`,
            );
            themeNodes.set(identity, parent);
        }
        const child = node(
            parent,
            "entry",
            edge.id,
            entry?.id,
            `Entry · Version ${entry?.version ?? draft?.version ?? "new"}`,
            [
                field("version", "Version", entry?.version, draft?.version, { required: true }),
                field("episodes", "Episodes", entry?.episodes, draft?.episodes),
                field("notes", "Notes", entry?.notes, draft?.notes),
                field("nsfw", "NSFW", entry?.nsfw, draft?.nsfw),
                field("spoiler", "Spoiler", entry?.spoiler, draft?.spoiler),
            ],
            animeBlocked ?? (!theme && !parent.publishedId ? "Save the theme first." : undefined),
        );
        if (child.publishedId === undefined) child.parentInput = { themeId: theme?.id ?? parent.publishedId };
        if (entry) entryNodes.set(`published:${entry.id}`, child);
        if (draft) entryNodes.set(`draft:${draft.id}`, child);
    }

    for (const comparison of submission.songStaffs) {
        const staff = comparison.songStaff;
        const edge = comparison.submission;
        const song = edge.song ?? staff?.song;
        const identity = edge.songSubmission ? `draft:${edge.songSubmission.id}` : `published:${song?.id}`;
        let parent = songContexts.get(identity);
        if (!parent) {
            parent = context(
                root,
                `song-context:${identity}`,
                `Song · ${titled(song ?? edge.songSubmission)?.label || "Unknown"}`,
            );
            parent = songDraft(parent, edge.id, edge.song, edge.songSubmission) ?? parent;
            songContexts.set(identity, parent);
        }
        const child = node(
            parent,
            "songStaff",
            edge.id,
            staff?.id,
            `Staff · ${staff?.artist.name.main || edge.artistSubmission?.name.main || edge.artist?.name.main || "New credit"}`,
            [
                draftRelation(
                    "songId",
                    "Song",
                    "song",
                    titled(staff?.song),
                    titled(edge.song),
                    titled(edge.songSubmission),
                    true,
                ),
                draftRelation(
                    "artistId",
                    "Artist",
                    "artist",
                    artistRef(staff?.artist),
                    artistRef(edge.artist),
                    artistRef(edge.artistSubmission),
                    true,
                ),
                draftRelation(
                    "memberId",
                    "Member",
                    "artist",
                    artistRef(staff?.member),
                    artistRef(edge.member),
                    artistRef(edge.memberSubmission),
                ),
                field("role", "Role", staff?.role, edge.role, { required: true }),
                field("alias", "Alias", staff?.alias, edge.alias),
                field("as", "As", staff?.as, edge.as),
                field("memberAlias", "Member alias", staff?.memberAlias, edge.memberAlias),
                field("memberAs", "Member as", staff?.memberAs, edge.memberAs),
                field("relevance", "Relevance", staff?.relevance, edge.relevance),
            ],
        );
        artistDraft(child, "artist", edge.id, edge.artist, edge.artistSubmission);
        artistDraft(child, "member", edge.id, edge.member, edge.memberSubmission);
    }

    for (const comparison of submission.series) {
        const edge = comparison.submission;
        const draft = edge.seriesSubmission;
        const child = node(root, "animeSeries", edge.id, comparison.series?.id, "Series association", [
            draftRelation(
                "seriesId",
                "Series",
                "series",
                titled(comparison.series?.series),
                titled(edge.series),
                titled(draft),
                true,
            ),
        ]);
        if (child.publishedId === undefined) child.parentInput = { animeId };
        if (draft)
            independent(
                child,
                "series",
                edge.id,
                draft.id,
                edge.series?.id,
                `Series · ${titled(edge.series ?? draft)?.label}`,
                [
                    field("title.romaji", "Romaji title", edge.series?.title.romaji, draft.title.romaji, {
                        required: true,
                    }),
                    field("slug", "Slug", edge.series?.slug, draft.slug, { required: true }),
                ],
            );
    }

    for (const comparison of submission.studios) {
        const edge = comparison.submission;
        const draft = edge.studioSubmission;
        const child = node(root, "animeStudio", edge.id, comparison.studio?.id, "Studio association", [
            draftRelation(
                "studioId",
                "Studio",
                "studio",
                named(comparison.studio?.studio),
                named(edge.studio),
                named(draft),
                true,
            ),
        ]);
        if (child.publishedId === undefined) child.parentInput = { animeId };
        if (draft)
            independent(
                child,
                "studio",
                edge.id,
                draft.id,
                edge.studio?.id,
                `Studio · ${edge.studio?.name || draft.name || "Unnamed"}`,
                [
                    field("name", "Name", edge.studio?.name, draft.name, { required: true }),
                    field("slug", "Slug", edge.studio?.slug, draft.slug, { required: true }),
                ],
            );
    }

    for (const comparison of submission.synonyms) {
        const synonym = comparison.synonym;
        const edge = comparison.submission;
        const owner = edge.artistSubmission ? draftNodes.get(`artist:${edge.artistSubmission.id}`) : undefined;
        const artist = edge.artist?.name.main || edge.artistSubmission?.name.main;
        const artistId = edge.artist?.id ?? owner?.publishedId;
        const child = node(
            owner ?? root,
            "synonym",
            edge.id,
            synonym?.id,
            `Synonym · ${artist ? `${artist} · ` : ""}${synonym?.text || "New synonym"}`,
            [
                field("text", "Text", synonym?.text, edge.synonymSubmission?.text, { required: true }),
                field("language", "Language", synonym?.language, edge.synonymSubmission?.language),
            ],
            animeBlocked ?? (edge.artistSubmission && artistId === undefined ? "Save the artist first." : undefined),
        );
        if (!synonym)
            child.parentInput = { entity: artistId !== undefined ? { artist: artistId } : { anime: animeId } };
    }

    for (const comparison of submission.resources) {
        const edge = comparison.submission;
        const resource = comparison.resource;
        const draft = edge.resourceSubmission;
        const owner = edge.artistSubmission
            ? draftNodes.get(`artist:${edge.artistSubmission.id}`)
            : edge.studioSubmission
              ? draftNodes.get(`studio:${edge.studioSubmission.id}`)
              : edge.songSubmission
                ? draftNodes.get(`song:${edge.songSubmission.id}`)
                : edge.entrySubmission
                  ? entryNodes.get(`draft:${edge.entrySubmission.id}`)
                  : comparison.entry
                    ? entryNodes.get(`published:${comparison.entry.id}`)
                    : undefined;
        const entity =
            edge.artist || edge.artistSubmission
                ? { artist: edge.artist?.id ?? owner?.publishedId }
                : edge.studio || edge.studioSubmission
                  ? { studio: edge.studio?.id ?? owner?.publishedId }
                  : edge.song || edge.songSubmission
                    ? { song: edge.song?.id ?? owner?.publishedId }
                    : comparison.entry || edge.entrySubmission
                      ? { entry: comparison.entry?.id ?? owner?.publishedId }
                      : { anime: animeId };
        const needsOwner = Object.values(entity).every((id) => id === undefined);
        const label =
            edge.artist?.name.main ||
            edge.artistSubmission?.name.main ||
            edge.studio?.name ||
            edge.studioSubmission?.name ||
            titled(edge.song ?? edge.songSubmission)?.label ||
            comparison.entry?.theme.slug ||
            "Anime";
        const child = node(
            owner ?? root,
            "resource",
            edge.id,
            resource?.id,
            `Resource · ${label} · ${resource?.site || draft?.site || "New resource"}`,
            [
                field("site", "Site", resource?.site, draft?.site, { required: true }),
                field("link", "Link", resource?.link, draft?.link, { required: true }),
                field("externalId", "External ID", resource?.externalId, draft?.externalId),
                field("as", "As", resource?.as, draft?.as),
            ],
            animeBlocked ?? (needsOwner ? "Save the related record first." : undefined),
        );
        if (!resource) child.parentInput = { entity };
    }

    return root;
}
