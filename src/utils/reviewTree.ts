import type { ARTIST_SUMMARY_CARD_ARTIST } from "@/components/card/ArtistSummaryCard";
import type { SONG_SUMMARY_CARD_SONG } from "@/components/card/SongSummaryCard";
import type { STUDIO_SUMMARY_CARD_STUDIO } from "@/components/card/StudioSummaryCard";
import type { FragmentType } from "@/graphql/generated";
import type { SubmissionReviewQuery } from "@/graphql/generated/graphql";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type ReviewSubmission = NonNullable<SubmissionReviewQuery["submission"]>;

export type ReviewValue = string | number | boolean | null;
export type ReviewValues = Record<string, ReviewValue>;

/** Records saved during this review session, keyed by `ReviewNode.key`. */
export type ReviewProgress = Record<string, { id: number; values: ReviewValues }>;

export type RelationKind = "song" | "group" | "artist" | "series" | "studio";

export type ReviewKind =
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
    | "synonym"
    | "artistMember"
    | "themeStaff";

/** The entity a synonym or resource belongs to. */
export type MetadataOwner = "anime" | "artist" | "song" | "studio" | "entry";

export interface ReviewEntityChoice {
    id: number;
    label: string;
    slug?: string | null;
    draft?: boolean;
    song?: FragmentType<typeof SONG_SUMMARY_CARD_SONG>;
    artist?: FragmentType<typeof ARTIST_SUMMARY_CARD_ARTIST>;
    studio?: FragmentType<typeof STUDIO_SUMMARY_CARD_STUDIO>;
}

export type ReviewSelections = Record<string, ReviewEntityChoice | null>;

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
    currentChoice?: ReviewEntityChoice;
    proposedChoice?: ReviewEntityChoice;
    draftChoice?: ReviewEntityChoice;
    resolvedChoice?: ReviewEntityChoice;
}

export interface ReviewNode {
    key: string;
    title: string;
    /** Context nodes (used only for grouping) have no kind. */
    kind?: ReviewKind;
    publishedId?: number;
    parentInput?: Record<string, unknown>;
    blockedReason?: string;
    themeGroupSlugs?: Record<number, string>;
    pendingThemeGroupSlug?: string | null;
    metadataOwner?: MetadataOwner;
    metadataOwnerId?: number;
    metadataOwnerLabel?: string;
    /** Form fields to show; every field is shown when undefined. */
    visibleFields?: Array<string>;
    fields: Array<ReviewField>;
    children: Array<ReviewNode>;
}

type ThemeEdge = ReviewSubmission["themes"][number]["submission"];
type StaffEdge = ReviewSubmission["songStaffs"][number]["submission"];
type MemberEdge = ReviewSubmission["artistMembers"][number]["submission"];
type ThemeStaffEdge = ReviewSubmission["themeStaffs"][number]["submission"];
type ResourceComparison = ReviewSubmission["resources"][number];
type StudioReference = ReviewSubmission["studios"][number]["submission"]["studio"];

// ---------------------------------------------------------------------------
// Value helpers
// ---------------------------------------------------------------------------

export function initialValue(field: ReviewField): ReviewValue {
    return field.resolvedValue !== undefined ? field.resolvedValue : (field.proposed ?? field.current);
}

/** Treats blank strings as `null` so they compare equal to missing values. */
export function normalValue(value: ReviewValue) {
    return typeof value === "string" ? value.trim() || null : value;
}

export function getReviewEntityChoice(
    field: ReviewField,
    value: ReviewValue,
    selected?: ReviewEntityChoice | null,
    edited = false,
): ReviewEntityChoice | null {
    if (typeof value !== "number") {
        return !edited && field.pendingDraft ? (field.draftChoice ?? null) : null;
    }

    const known = [selected, field.currentChoice, field.proposedChoice, field.resolvedChoice];
    return known.find((choice) => choice?.id === value) ?? { id: value, label: `${field.label} #${value}` };
}

/** Keeps only the general fields the submitter changed when the submission edits an existing record. */
function changedFieldsOnly(fields: Array<ReviewField>, changedFields: Array<string>, isEdit: boolean) {
    if (!isEdit) return { fields, visibleFields: undefined };

    const visibleFields = changedFields.filter((path) => fields.some((field) => field.path === path));

    return { fields: fields.filter((field) => visibleFields.includes(field.path)), visibleFields };
}

// ---------------------------------------------------------------------------
// Field builders
// ---------------------------------------------------------------------------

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

function relationField(
    path: string,
    label: string,
    kind: RelationKind,
    current: ReviewEntityChoice | null,
    proposed: ReviewEntityChoice | null,
    draft: ReviewEntityChoice | null,
    resolved: ReviewEntityChoice | null,
    required = false,
): ReviewField {
    let proposedLabel: string | undefined;
    if (draft) {
        proposedLabel = proposed ? `${draft.label} (draft for #${proposed.id})` : `New ${kind} · ${draft.label}`;
    } else if (proposed) {
        proposedLabel = `${proposed.label} (#${proposed.id})`;
    }

    return field(path, label, current?.id, proposed?.id ?? draft?.id, {
        relation: kind,
        required,
        currentLabel: current ? `${current.label} (#${current.id})` : undefined,
        proposedLabel,
        resolvedValue: draft ? (resolved?.id ?? null) : undefined,
        pendingDraft: !!draft && !resolved,
        currentChoice: current ?? undefined,
        proposedChoice: proposed ?? undefined,
        draftChoice: draft ? { ...draft, draft: true } : undefined,
        resolvedChoice: resolved ?? undefined,
    });
}

// ---------------------------------------------------------------------------
// Entity references
// ---------------------------------------------------------------------------

function namedRef(value?: { id: number; name: string | null; slug?: string | null } | null): ReviewEntityChoice | null {
    return value ? { id: value.id, label: value.name || "Unnamed", slug: value.slug } : null;
}

function titledRef(
    value?: { id: number; slug?: string | null; title: { romaji: string | null; native?: string | null } } | null,
): ReviewEntityChoice | null {
    return value
        ? { id: value.id, label: value.title.romaji || value.title.native || "Untitled", slug: value.slug }
        : null;
}

function songRef(value?: ThemeEdge["song"] | null): ReviewEntityChoice | null {
    return value ? { ...titledRef(value)!, song: value } : null;
}

function artistRef(
    value?: { id: number; name: { main: string | null }; slug?: string | null } | null,
    artist?: FragmentType<typeof ARTIST_SUMMARY_CARD_ARTIST> | null,
): ReviewEntityChoice | null {
    return value
        ? { ...namedRef({ id: value.id, name: value.name.main, slug: value.slug })!, artist: artist ?? undefined }
        : null;
}

function studioRef(value?: StudioReference | null): ReviewEntityChoice | null {
    return value ? { ...namedRef(value)!, studio: value } : null;
}

function getResourceOwnerKind({ entry, submission: edge }: ResourceComparison): MetadataOwner {
    if (edge.artist || edge.artistSubmission) return "artist";
    if (edge.studio || edge.studioSubmission) return "studio";
    if (edge.song || edge.songSubmission) return "song";
    if (entry || edge.entrySubmission) return "entry";
    return "anime";
}

/** Draft entities share one key per drafted record, so artists and members collapse into one node. */
function draftKey(kind: ReviewKind | RelationKind, id: number) {
    return `draft:${kind === "member" ? "artist" : kind}:${id}`;
}

// ---------------------------------------------------------------------------
// Tree builder
// ---------------------------------------------------------------------------

/**
 * Turns a submission into a tree of reviewable records. Records the moderator already saved
 * in this session (`progress`) are treated as published, which unlocks the records depending on them.
 */
export function buildReviewTree(submission: ReviewSubmission, progress: ReviewProgress): ReviewNode {
    const draftNodes = new Map<string, ReviewNode>();
    const publishedNodes = new Map<string, ReviewNode>();
    const themeNodes = new Map<string, ReviewNode>();
    const entryNodes = new Map<string, ReviewNode>();
    const songContexts = new Map<string, ReviewNode>();

    function withSavedProgress(node: ReviewNode): ReviewNode {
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

    /** Resolves a draft reference to the record it was saved as during this session, if any. */
    function resolveDraft(
        kind: RelationKind,
        published: ReviewEntityChoice | null,
        draft: ReviewEntityChoice | null,
    ): ReviewEntityChoice | null {
        if (published || !draft) return published;

        const saved = progress[draftKey(kind, draft.id)];
        if (!saved) return null;

        const label =
            saved.values["name.main"] ??
            saved.values.name ??
            saved.values["title.romaji"] ??
            saved.values["title.native"] ??
            draft.label;
        return {
            ...draft,
            id: saved.id,
            label: String(label),
            slug: typeof saved.values.slug === "string" ? saved.values.slug : draft.slug,
        };
    }

    function draftRelation(
        path: string,
        label: string,
        kind: RelationKind,
        current: ReviewEntityChoice | null,
        proposed: ReviewEntityChoice | null,
        draft: ReviewEntityChoice | null,
        required = false,
    ) {
        return relationField(
            path,
            label,
            kind,
            current,
            proposed,
            draft,
            resolveDraft(kind, proposed, draft),
            required,
        );
    }

    const currentAnime = submission.anime;
    const draftAnime = submission.animeSubmission;
    const currentArtist = submission.artist;
    const draftArtist = submission.artistSubmission;
    const root = withSavedProgress(
        submission.type === "ARTIST"
            ? {
                  key: "artist",
                  kind: "artist",
                  publishedId: currentArtist?.id,
                  title: "Artist details",
                  ...changedFieldsOnly(
                      [
                          field("name.main", "Name", currentArtist?.name.main, draftArtist?.name.main, {
                              required: true,
                          }),
                          field("name.native", "Native name", currentArtist?.name.native, draftArtist?.name.native),
                          field("slug", "Slug", currentArtist?.slug, draftArtist?.slug, { required: true }),
                          field("information", "Information", currentArtist?.information, draftArtist?.information),
                      ],
                      submission.changedFields,
                      !!currentArtist,
                  ),
                  children: [],
              }
            : {
                  key: "anime",
                  kind: "anime",
                  publishedId: currentAnime?.id,
                  title: "Anime details",
                  ...changedFieldsOnly(
                      [
                          field("title.romaji", "Romaji title", currentAnime?.title.romaji, draftAnime?.title.romaji, {
                              required: true,
                          }),
                          field(
                              "title.english",
                              "English title",
                              currentAnime?.title.english,
                              draftAnime?.title.english,
                          ),
                          field("title.native", "Native title", currentAnime?.title.native, draftAnime?.title.native),
                          field("slug", "Slug", currentAnime?.slug, draftAnime?.slug, { required: true }),
                          field("year", "Year", currentAnime?.year, draftAnime?.year),
                          field("season", "Season", currentAnime?.season, draftAnime?.season),
                          field("format", "Format", currentAnime?.format, draftAnime?.format),
                          field("synopsis", "Synopsis", currentAnime?.synopsis, draftAnime?.synopsis),
                      ],
                      submission.changedFields,
                      !!currentAnime,
                  ),
                  children: [],
              },
    );
    if (root.kind === "artist" && root.publishedId !== undefined) {
        publishedNodes.set(`artist:${root.publishedId}`, root);
    }
    const animeId = root.kind === "anime" ? root.publishedId : undefined;
    const animeBlocked = root.publishedId === undefined ? "Save the anime first." : undefined;

    function addRecord(
        parent: ReviewNode,
        kind: ReviewKind,
        edgeId: number,
        publishedId: number | undefined,
        title: string,
        fields: Array<ReviewField>,
        blockedReason = animeBlocked,
        key = `${kind}:${edgeId}`,
    ): ReviewNode {
        const child = withSavedProgress({ key, kind, publishedId, title, fields, blockedReason, children: [] });
        parent.children.push(child);
        return child;
    }

    /** Adds a node without a kind, used only to group records under a heading. */
    function addContext(parent: ReviewNode, key: string, title: string): ReviewNode {
        const child: ReviewNode = { key, title, fields: [], children: [] };
        parent.children.push(child);
        return child;
    }

    /** Adds a drafted entity once, even if several edges reference the same draft. */
    function addDraftEntity(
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

        const child = addRecord(
            parent,
            kind,
            edgeId,
            publishedId,
            title,
            fields,
            animeBlocked,
            draftKey(kind, draftId),
        );
        draftNodes.set(identity, child);
        if (child.publishedId !== undefined) {
            publishedNodes.set(`${kind === "member" ? "artist" : kind}:${child.publishedId}`, child);
        }
        return child;
    }

    function addSongDraft(
        parent: ReviewNode,
        edgeId: number,
        song: ThemeEdge["song"],
        draft: ThemeEdge["songSubmission"],
    ) {
        if (!draft) return undefined;

        return addDraftEntity(parent, "song", edgeId, draft.id, song?.id, `Song · ${titledRef(song ?? draft)?.label}`, [
            field("title.romaji", "Romaji title", song?.title.romaji, draft.title.romaji, { required: !song }),
            field("title.native", "Native title", song?.title.native, draft.title.native, { required: !song }),
        ]);
    }

    function addArtistDraft(
        parent: ReviewNode,
        kind: "artist" | "member",
        edgeId: number,
        artist: StaffEdge["artist"] | MemberEdge["artist"] | ThemeStaffEdge["artist"],
        draft: StaffEdge["artistSubmission"] | MemberEdge["artistSubmission"] | ThemeStaffEdge["artistSubmission"],
    ) {
        if (!draft) return;

        addDraftEntity(parent, kind, edgeId, draft.id, artist?.id, `Artist · ${artistRef(artist ?? draft)?.label}`, [
            field("name.main", "Name", artist?.name.main, draft.name.main, { required: true }),
            field("name.native", "Native name", artist?.name.native, draft.name.native, { required: !artist }),
            field("slug", "Slug", artist?.slug, draft.slug, { required: true }),
            field("information", "Information", artist?.information, draft.information),
        ]);
    }

    function addThemes() {
        for (const { theme, submission: edge } of submission.themes) {
            const draft = edge.themeSubmission;
            const child = addRecord(
                root,
                "theme",
                edge.id,
                theme?.id,
                `Theme · ${theme?.slug || draft?.slug || "New theme"}`,
                [
                    field("slug", "Slug", theme?.slug, draft?.slug, { required: true }),
                    field("type", "Type", theme?.type, draft?.type, { required: true }),
                    field("sequence", "Sequence", theme?.sequence, draft?.sequence),
                    draftRelation(
                        "songId",
                        "Song",
                        "song",
                        songRef(theme?.song),
                        songRef(edge.song),
                        titledRef(edge.songSubmission),
                    ),
                    draftRelation(
                        "groupId",
                        "Group",
                        "group",
                        namedRef(theme?.group),
                        namedRef(edge.group),
                        namedRef(edge.groupSubmission),
                    ),
                ],
            );

            // Known group slugs let the theme slug be regenerated when type, sequence or group change.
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

            const song = addSongDraft(child, edge.id, edge.song, edge.songSubmission);
            const relatedSong = edge.song ?? theme?.song;
            if (relatedSong) songContexts.set(`published:${relatedSong.id}`, song ?? child);
            if (edge.songSubmission) songContexts.set(`draft:${edge.songSubmission.id}`, song ?? child);

            const group = edge.groupSubmission;
            if (group) {
                addDraftEntity(
                    child,
                    "group",
                    edge.id,
                    group.id,
                    edge.group?.id,
                    `Group · ${edge.group?.name || group.name || "New group"}`,
                    [
                        field("name", "Name", edge.group?.name, group.name, { required: true }),
                        field("slug", "Slug", edge.group?.slug, group.slug, { required: true }),
                    ],
                );
            }
        }
    }

    function addEntries() {
        for (const { theme, entry, submission: edge } of submission.entries) {
            const draft = edge.entrySubmission;
            const identity = edge.themeSubmission ? `draft:${edge.themeSubmission.id}` : `published:${theme?.id}`;

            let parent = themeNodes.get(identity);
            if (!parent) {
                parent = addContext(
                    root,
                    `theme-context:${identity}`,
                    `Theme · ${edge.themeSubmission?.slug || theme?.slug || "Unknown"}`,
                );
                themeNodes.set(identity, parent);
            }

            const child = addRecord(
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
    }

    function addThemeStaffs() {
        for (const { theme, themeStaff: current, submission: edge } of submission.themeStaffs) {
            const identity = edge.themeSubmission ? `draft:${edge.themeSubmission.id}` : `published:${theme?.id}`;

            let parent = themeNodes.get(identity);
            if (!parent) {
                parent = addContext(
                    root,
                    `theme-context:${identity}`,
                    `Theme · ${edge.themeSubmission?.slug || theme?.slug || "Unknown"}`,
                );
                themeNodes.set(identity, parent);
            }

            const artistName =
                edge.artist?.name.main || edge.artistSubmission?.name.main || current?.artist.name.main || "New credit";

            const child = addRecord(
                parent,
                "themeStaff",
                edge.id,
                current?.id,
                `Staff · ${artistName}`,
                [
                    draftRelation(
                        "artistId",
                        "Artist",
                        "artist",
                        artistRef(current?.artist, current?.artist),
                        artistRef(edge.artist, edge.artist),
                        artistRef(edge.artistSubmission),
                        true,
                    ),
                    field("role", "Role", current?.role, edge.role, { required: true }),
                    field("alias", "Alias", current?.alias, edge.alias),
                    field("relevance", "Relevance", current?.relevance, edge.relevance),
                ],
                animeBlocked ?? (!theme && !parent.publishedId ? "Save the theme first." : undefined),
            );
            if (child.publishedId === undefined) child.parentInput = { themeId: theme?.id ?? parent.publishedId };

            addArtistDraft(child, "artist", edge.id, edge.artist, edge.artistSubmission);
        }
    }

    function addSongStaffs() {
        for (const { songStaff: staff, submission: edge } of submission.songStaffs) {
            const song = edge.song ?? staff?.song;
            const identity = edge.songSubmission ? `draft:${edge.songSubmission.id}` : `published:${song?.id}`;

            let parent = songContexts.get(identity);
            if (!parent) {
                parent = addContext(
                    root,
                    `song-context:${identity}`,
                    `Song · ${titledRef(song ?? edge.songSubmission)?.label || "Unknown"}`,
                );
                parent = addSongDraft(parent, edge.id, edge.song, edge.songSubmission) ?? parent;
                songContexts.set(identity, parent);
            }

            const artistName =
                staff?.artist.name.main || edge.artistSubmission?.name.main || edge.artist?.name.main || "New credit";
            const child = addRecord(parent, "songStaff", edge.id, staff?.id, `Staff · ${artistName}`, [
                draftRelation(
                    "songId",
                    "Song",
                    "song",
                    songRef(staff?.song),
                    songRef(edge.song),
                    titledRef(edge.songSubmission),
                    true,
                ),
                draftRelation(
                    "artistId",
                    "Artist",
                    "artist",
                    artistRef(staff?.artist, staff?.artist),
                    artistRef(edge.artist, edge.artist),
                    artistRef(edge.artistSubmission),
                    true,
                ),
                draftRelation(
                    "memberId",
                    "Member",
                    "artist",
                    artistRef(staff?.member, staff?.member),
                    artistRef(edge.member, edge.member),
                    artistRef(edge.memberSubmission),
                ),
                field("role", "Role", staff?.role, edge.role, { required: true }),
                field("alias", "Alias", staff?.alias, edge.alias),
                field("as", "As", staff?.as, edge.as),
                field("memberAlias", "Member alias", staff?.memberAlias, edge.memberAlias),
                field("memberAs", "Member as", staff?.memberAs, edge.memberAs),
                field("relevance", "Relevance", staff?.relevance, edge.relevance),
            ]);

            addArtistDraft(child, "artist", edge.id, edge.artist, edge.artistSubmission);
            addArtistDraft(child, "member", edge.id, edge.member, edge.memberSubmission);
        }
    }

    function addArtistMembers() {
        for (const { artistMember: current, submission: edge } of submission.artistMembers) {
            const owner =
                (edge.artistSubmission ? draftNodes.get(`artist:${edge.artistSubmission.id}`) : undefined) ??
                (edge.artist ? publishedNodes.get(`artist:${edge.artist.id}`) : undefined);
            const artistName =
                edge.artist?.name.main || edge.artistSubmission?.name.main || current?.artist.name.main || "Artist";
            const memberName =
                edge.member?.name.main || edge.memberSubmission?.name.main || current?.member.name.main || "New member";
            const prefix = owner ? "" : `${artistName} · `;

            const child = addRecord(
                owner ?? root,
                "artistMember",
                edge.id,
                current?.id,
                `Member · ${prefix}${memberName}`,
                [
                    draftRelation(
                        "artistId",
                        "Artist",
                        "artist",
                        artistRef(current?.artist, current?.artist),
                        artistRef(edge.artist, edge.artist),
                        artistRef(edge.artistSubmission),
                        true,
                    ),
                    draftRelation(
                        "memberId",
                        "Member",
                        "artist",
                        artistRef(current?.member, current?.member),
                        artistRef(edge.member, edge.member),
                        artistRef(edge.memberSubmission),
                        true,
                    ),
                    field("alias", "Alias", current?.alias, edge.alias),
                    field("as", "As", current?.as, edge.as),
                    field("notes", "Notes", current?.notes, edge.notes),
                    field("relevance", "Relevance", current?.relevance, edge.relevance),
                ],
            );

            addArtistDraft(child, "artist", edge.id, edge.artist, edge.artistSubmission);
            addArtistDraft(child, "member", edge.id, edge.member, edge.memberSubmission);
        }
    }

    function addSeries() {
        for (const { animeSeries: current, submission: edge } of submission.series) {
            const draft = edge.seriesSubmission;
            const title = titledRef(edge.series ?? draft ?? current?.series)?.label || "Series";
            const child = addRecord(root, "animeSeries", edge.id, current?.id, `Series link · ${title}`, [
                draftRelation(
                    "seriesId",
                    "Series",
                    "series",
                    titledRef(current?.series),
                    titledRef(edge.series),
                    titledRef(draft),
                    true,
                ),
            ]);
            if (child.publishedId === undefined) child.parentInput = { animeId };

            if (draft) {
                addDraftEntity(
                    child,
                    "series",
                    edge.id,
                    draft.id,
                    edge.series?.id,
                    `Series · ${titledRef(edge.series ?? draft)?.label}`,
                    [
                        field("title.romaji", "Romaji title", edge.series?.title.romaji, draft.title.romaji, {
                            required: true,
                        }),
                        field("slug", "Slug", edge.series?.slug, draft.slug, { required: true }),
                    ],
                );
            }
        }
    }

    function addStudios() {
        for (const { animeStudio: current, submission: edge } of submission.studios) {
            const draft = edge.studioSubmission;
            const name = namedRef(edge.studio ?? draft ?? current?.studio)?.label || "Studio";
            const child = addRecord(root, "animeStudio", edge.id, current?.id, `Studio link · ${name}`, [
                draftRelation(
                    "studioId",
                    "Studio",
                    "studio",
                    studioRef(current?.studio),
                    studioRef(edge.studio),
                    namedRef(draft),
                    true,
                ),
            ]);
            if (child.publishedId === undefined) child.parentInput = { animeId };

            if (draft) {
                addDraftEntity(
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
        }
    }

    function addSynonyms() {
        for (const { synonym, submission: edge } of submission.synonyms) {
            const owner =
                (edge.artistSubmission ? draftNodes.get(`artist:${edge.artistSubmission.id}`) : undefined) ??
                (edge.artist ? publishedNodes.get(`artist:${edge.artist.id}`) : undefined);
            const artistName = edge.artist?.name.main || edge.artistSubmission?.name.main;
            const artistId = edge.artist?.id ?? owner?.publishedId;
            const text = synonym?.text || edge.synonymSubmission?.text || "New synonym";
            // Only show the artist in the title when the synonym isn't nested under that artist.
            const prefix = artistName && !owner ? `${artistName} · ` : "";

            const child = addRecord(
                owner ?? root,
                "synonym",
                edge.id,
                synonym?.id,
                `Synonym · ${prefix}${text}`,
                [
                    field("text", "Text", synonym?.text, edge.synonymSubmission?.text, { required: true }),
                    field("language", "Language", synonym?.language, edge.synonymSubmission?.language),
                ],
                animeBlocked ??
                    (edge.artistSubmission && artistId === undefined ? "Save the artist first." : undefined),
            );
            child.metadataOwner = edge.artist || edge.artistSubmission ? "artist" : "anime";
            if (!synonym) {
                child.parentInput = { entity: artistId !== undefined ? { artist: artistId } : { anime: animeId } };
            }
        }
    }

    function findResourceOwner(kind: MetadataOwner, { entry, submission: edge }: ResourceComparison) {
        const lookup = (nodes: Map<string, ReviewNode>, prefix: string, reference?: { id: number } | null) =>
            reference ? nodes.get(`${prefix}:${reference.id}`) : undefined;

        switch (kind) {
            case "artist":
                return (
                    lookup(draftNodes, "artist", edge.artistSubmission) ?? lookup(publishedNodes, "artist", edge.artist)
                );
            case "studio":
                return (
                    lookup(draftNodes, "studio", edge.studioSubmission) ?? lookup(publishedNodes, "studio", edge.studio)
                );
            case "song":
                return lookup(draftNodes, "song", edge.songSubmission) ?? lookup(publishedNodes, "song", edge.song);
            case "entry":
                return lookup(entryNodes, "draft", edge.entrySubmission) ?? lookup(entryNodes, "published", entry);
            default:
                return undefined;
        }
    }

    function addResources() {
        for (const comparison of submission.resources) {
            const { resource, submission: edge } = comparison;
            const draft = edge.resourceSubmission;
            const ownerKind = getResourceOwnerKind(comparison);
            const owner = findResourceOwner(ownerKind, comparison);
            const ownerId = (published?: { id: number } | null) => published?.id ?? owner?.publishedId;

            const entity = {
                artist: { artist: ownerId(edge.artist) },
                studio: { studio: ownerId(edge.studio) },
                song: { song: ownerId(edge.song) },
                entry: { entry: ownerId(comparison.entry) },
                anime: { anime: animeId },
            }[ownerKind];
            const needsOwner = Object.values(entity).every((id) => id === undefined);

            const ownerLabel =
                edge.artist?.name.main ||
                edge.artistSubmission?.name.main ||
                edge.studio?.name ||
                edge.studioSubmission?.name ||
                titledRef(edge.song ?? edge.songSubmission)?.label ||
                comparison.entry?.theme.slug ||
                "Anime";
            // Only show the owner in the title when the resource isn't nested under it.
            const prefix = !owner && ownerKind !== "anime" && ownerKind !== "studio" ? `${ownerLabel} · ` : "";
            const site = resource?.site || draft?.site || "New resource";

            const child = addRecord(
                owner ?? root,
                "resource",
                edge.id,
                resource?.id,
                `Resource · ${prefix}${site}`,
                [
                    field("site", "Site", resource?.site, draft?.site, { required: true }),
                    field("link", "Link", resource?.link, draft?.link, { required: true }),
                    field("externalId", "External ID", resource?.externalId, draft?.externalId),
                    field("as", "As", resource?.as, draft?.as),
                ],
                animeBlocked ?? (needsOwner ? "Save the related record first." : undefined),
            );
            child.metadataOwner = ownerKind;
            if (ownerKind === "studio") {
                child.metadataOwnerId = edge.studio?.id;
                child.metadataOwnerLabel = `Studio · ${ownerLabel}`;
            }
            if (!resource) child.parentInput = { entity };
        }
    }

    // Order matters: later steps attach records to nodes created by earlier ones.
    addThemes();
    addEntries();
    addThemeStaffs();
    addSongStaffs();
    addArtistMembers();
    addSeries();
    addStudios();
    addSynonyms();
    addResources();

    return root;
}

/**
 * When the moderator links the submission to a different anime, records saved against the
 * previous anime no longer apply. Keep only drafts and records that don't belong to the anime.
 */
export function keepAnimeIndependentProgress(submission: ReviewSubmission, progress: ReviewProgress): ReviewProgress {
    const independentKeys = new Set([
        ...submission.songStaffs.map(({ submission }) => `songStaff:${submission.id}`),
        ...submission.artistMembers.map(({ submission }) => `artistMember:${submission.id}`),
        ...submission.synonyms
            .filter(({ submission }) => submission.artist || submission.artistSubmission)
            .map(({ submission }) => `synonym:${submission.id}`),
        ...submission.resources
            .filter((comparison) => {
                const owner = getResourceOwnerKind(comparison);
                return owner === "artist" || owner === "studio" || owner === "song";
            })
            .map(({ submission }) => `resource:${submission.id}`),
    ]);

    return Object.fromEntries(
        Object.entries(progress).filter(([key]) => key.startsWith("draft:") || independentKeys.has(key)),
    );
}
