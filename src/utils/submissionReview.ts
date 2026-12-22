import type { ARTIST_SUMMARY_CARD_ARTIST } from "@/components/card/ArtistSummaryCard";
import type { SONG_SUMMARY_CARD_SONG } from "@/components/card/SongSummaryCard";
import type { STUDIO_SUMMARY_CARD_STUDIO } from "@/components/card/StudioSummaryCard";
import type { FragmentType } from "@/graphql/generated";
import type { SubmissionReviewQuery, SubmissionType } from "@/graphql/generated/graphql";

export type ReviewSubmission = NonNullable<SubmissionReviewQuery["submission"]>;

export type ReviewValue = string | number | boolean | null;
export type ReviewValues = Record<string, ReviewValue>;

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
    resolvedValue?: ReviewValue;
    pendingDraft?: boolean;
    currentChoice?: ReviewEntityChoice;
    proposedChoice?: ReviewEntityChoice;
    draftChoice?: ReviewEntityChoice;
    resolvedChoice?: ReviewEntityChoice;
}

export interface ReviewRecord {
    key: string;
    kind: ReviewKind;
    title: string;
    subtitle?: string;
    publishedId?: number;
    fields: Array<ReviewField>;
    visibleFields?: Array<string>;
    blockedReason?: string;
    createInput?: Record<string, unknown>;
    comparisonId?: number;
    draftInput?: Record<string, unknown>;
    themeGroupSlugs?: Record<number, string>;
    pendingThemeGroupSlug?: string | null;
}

export interface ReviewBlock {
    key: string;
    title?: string;
    records: Array<ReviewRecord>;
}

export interface ReviewGroup {
    label: string;
    blocks: Array<ReviewBlock>;
}

export interface ReviewSection {
    key: string;
    label: string;
    groups: Array<ReviewGroup>;
    count: number;
}

export interface SubmissionReviewPlan {
    root: ReviewRecord;
    sections: Array<ReviewSection>;
}

interface ReviewLayout {
    sections: Array<{ key: string; label: string; groups: Array<string> }>;
    draftArtist: (kind: "artist" | "member") => [section: string, group: string];
    member: [section: string, group: string];
}

const ANIME_SECTIONS = [
    { key: "anime", label: "Anime", groups: ["Anime details", "Synonyms", "Resources"] },
    {
        key: "songs",
        label: "Songs & artists",
        groups: ["Songs", "Artists", "Song staff", "Artist members", "Song resources", "Artist resources & synonyms"],
    },
    {
        key: "themes",
        label: "Themes & entries",
        groups: ["Groups", "Themes", "Entries", "Theme staff", "Entry resources"],
    },
    { key: "series", label: "Series", groups: ["Series"] },
    { key: "studios", label: "Studios", groups: ["Studios", "Resources"] },
];

const ARTIST_SECTIONS = [
    { key: "artist", label: "Artist", groups: ["Artist details"] },
    { key: "members", label: "Members", groups: ["Members", "New artists"] },
];

const REVIEW_LAYOUTS: Record<SubmissionType, ReviewLayout> = {
    ANIME: {
        sections: ANIME_SECTIONS,
        draftArtist: () => ["songs", "Artists"],
        member: ["songs", "Artist members"],
    },
    ARTIST: {
        sections: ARTIST_SECTIONS,
        draftArtist: (kind) => (kind === "member" ? ["members", "New artists"] : ["artist", "Artist details"]),
        member: ["members", "Members"],
    },
};

type ThemeComparison = ReviewSubmission["themes"][number];
type ThemeEdge = ThemeComparison["submission"];
type ResourceComparison = ReviewSubmission["resources"][number];
type ArtistReference = { id: number; slug?: string | null; name: { main: string | null } };
type ArtistDetails = {
    id: number;
    slug?: string | null;
    name: { main: string | null; native?: string | null };
    information?: string | null;
};

export function initialValue(field: ReviewField): ReviewValue {
    return field.resolvedValue !== undefined ? field.resolvedValue : (field.proposed ?? field.current);
}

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

function field(
    path: string,
    label: string,
    current: ReviewValue | undefined,
    proposed: ReviewValue | undefined,
    required = false,
): ReviewField {
    return { path, label, current: current ?? null, proposed: proposed ?? null, required };
}

function named(value?: { id: number; name: string | null; slug?: string | null } | null): ReviewEntityChoice | null {
    return value ? { id: value.id, label: value.name || "Unnamed", slug: value.slug } : null;
}

function titled(
    value?: { id: number; slug?: string | null; title: { romaji: string | null; native?: string | null } } | null,
): ReviewEntityChoice | null {
    return value
        ? { id: value.id, label: value.title.romaji || value.title.native || "Untitled", slug: value.slug }
        : null;
}

function songChoice(song?: ThemeEdge["song"]): ReviewEntityChoice | null {
    return song ? { ...titled(song)!, song } : null;
}

function artistChoice(
    artist?: ArtistReference | null,
    fragment?: FragmentType<typeof ARTIST_SUMMARY_CARD_ARTIST> | null,
): ReviewEntityChoice | null {
    return artist
        ? { id: artist.id, label: artist.name.main || "Unnamed", slug: artist.slug, artist: fragment ?? undefined }
        : null;
}

function studioChoice(studio?: ReviewSubmission["studios"][number]["submission"]["studio"]): ReviewEntityChoice | null {
    return studio ? { ...named(studio)!, studio } : null;
}

function draftKey(kind: RelationKind, id: number) {
    return `draft:${kind}:${id}`;
}

function resourceOwner({ entry, submission: edge }: ResourceComparison) {
    if (edge.artist || edge.artistSubmission) return "artist";
    if (edge.studio || edge.studioSubmission) return "studio";
    if (edge.song || edge.songSubmission) return "song";
    if (entry || edge.entrySubmission) return "entry";
    return "anime";
}

export function buildSubmissionReview(submission: ReviewSubmission, progress: ReviewProgress): SubmissionReviewPlan {
    const layout = REVIEW_LAYOUTS[submission.type];
    const definitions = layout.sections;
    const placements = new Map<string, { section: string; group: string; block: ReviewBlock }>();
    const blocksByRecord = new Map<string, ReviewBlock>();
    const records = new Map<string, ReviewRecord>();

    function place(section: string, group: string, blockKey: string, record: ReviewRecord, blockTitle?: string) {
        const placement = placements.get(blockKey) ?? {
            section,
            group,
            block: { key: blockKey, title: blockTitle, records: [] },
        };

        placement.block.records.push(record);
        placements.set(blockKey, placement);
        blocksByRecord.set(record.key, placement.block);
        records.set(record.key, record);
    }

    function attach(owner: ReviewRecord, record: ReviewRecord) {
        const block = blocksByRecord.get(owner.key)!;

        block.records.push(record);
        blocksByRecord.set(record.key, block);
        records.set(record.key, record);
    }

    function create(record: ReviewRecord): ReviewRecord {
        const saved = progress[record.key];

        if (record.publishedId !== undefined || !saved) {
            return record;
        }

        return {
            ...record,
            publishedId: saved.id,
            fields: record.fields.map((field) => ({ ...field, current: saved.values[field.path] ?? null })),
        };
    }

    function savedDraft(kind: RelationKind, draft: ReviewEntityChoice | null): ReviewEntityChoice | null {
        const saved = draft && progress[draftKey(kind, draft.id)];

        if (!draft || !saved) {
            return null;
        }

        const label =
            saved.values["name.main"] ??
            saved.values.name ??
            saved.values["title.romaji"] ??
            saved.values["title.native"];

        return {
            ...draft,
            id: saved.id,
            label: label ? String(label) : draft.label,
            slug: typeof saved.values.slug === "string" ? saved.values.slug : draft.slug,
        };
    }

    function relation(
        path: string,
        label: string,
        kind: RelationKind,
        current: ReviewEntityChoice | null,
        proposed: ReviewEntityChoice | null,
        draft: ReviewEntityChoice | null,
        required = false,
    ): ReviewField {
        const resolved = proposed ?? savedDraft(kind, draft);

        return {
            ...field(path, label, current?.id, proposed?.id ?? draft?.id, required),
            relation: kind,
            resolvedValue: draft ? (resolved?.id ?? null) : undefined,
            pendingDraft: !!draft && !resolved,
            currentChoice: current ?? undefined,
            proposedChoice: proposed ?? undefined,
            draftChoice: draft ? { ...draft, draft: true } : undefined,
            resolvedChoice: resolved ?? undefined,
        };
    }

    const roots: Record<SubmissionType, () => ReviewRecord> = { ANIME: animeRoot, ARTIST: artistRoot };
    const root = roots[submission.type]();
    const rootSection = definitions[0];

    place(rootSection.key, rootSection.groups[0], root.key, root);

    const isAnime = submission.type === "ANIME";
    const animeId = isAnime ? root.publishedId : undefined;
    const waitForAnime = isAnime && root.publishedId === undefined ? "Save the anime first." : undefined;

    function animeRoot(): ReviewRecord {
        const current = submission.anime;
        const draft = submission.animeSubmission;
        const fields = [
            field("title.romaji", "Romaji title", current?.title.romaji, draft?.title.romaji, true),
            field("title.english", "English title", current?.title.english, draft?.title.english),
            field("title.native", "Native title", current?.title.native, draft?.title.native),
            field("slug", "Slug", current?.slug, draft?.slug, true),
            field("year", "Year", current?.year, draft?.year),
            field("season", "Season", current?.season, draft?.season),
            field("format", "Format", current?.format, draft?.format),
            field("synopsis", "Synopsis", current?.synopsis, draft?.synopsis),
        ];

        return create({
            key: "anime",
            kind: "anime",
            title: "Anime details",
            publishedId: current?.id,
            draftInput: draft ? {} : undefined,
            ...onlyChangedFields(fields, !!current),
        });
    }

    function artistRoot(): ReviewRecord {
        const current = submission.artist;
        const draft = submission.artistSubmission;
        const fields = [
            field("name.main", "Name", current?.name.main, draft?.name.main, true),
            field("name.native", "Native name", current?.name.native, draft?.name.native),
            field("slug", "Slug", current?.slug, draft?.slug, true),
            field("information", "Information", current?.information, draft?.information),
        ];

        return create({
            key: "artist",
            kind: "artist",
            title: "Artist details",
            publishedId: current?.id,
            draftInput: draft ? { draftId: draft.id } : undefined,
            ...onlyChangedFields(fields, !!current),
        });
    }

    function onlyChangedFields(fields: Array<ReviewField>, isEdit: boolean) {
        if (!isEdit) {
            return { fields };
        }

        const visibleFields = submission.changedFields.filter((path) => fields.some((field) => field.path === path));

        return { fields: fields.filter((field) => visibleFields.includes(field.path)), visibleFields };
    }

    function artistRecord(artist: ArtistReference | null | undefined) {
        if (!artist) {
            return undefined;
        }

        return root.kind === "artist" && root.publishedId === artist.id ? root : records.get(`artist:${artist.id}`);
    }

    function draftArtistRecord(draft: { id: number } | null | undefined) {
        return draft ? records.get(draftKey("artist", draft.id)) : undefined;
    }

    function addDraftArtist(
        kind: "artist" | "member",
        artist: ArtistDetails | null | undefined,
        draft: ArtistDetails | null | undefined,
    ) {
        if (!draft || records.has(draftKey("artist", draft.id))) {
            return;
        }

        const record = create({
            key: draftKey("artist", draft.id),
            kind,
            draftInput: { draftId: draft.id },
            title: `Artist · ${artist?.name.main || draft.name.main || "Unnamed"}`,
            publishedId: artist?.id,
            blockedReason: waitForAnime,
            fields: [
                field("name.main", "Name", artist?.name.main, draft.name.main, true),
                field("name.native", "Native name", artist?.name.native, draft.name.native, !artist),
                field("slug", "Slug", artist?.slug, draft.slug, true),
                field("information", "Information", artist?.information, draft.information),
            ],
        });

        const [section, group] = layout.draftArtist(kind);

        place(section, group, record.key, record);

        if (record.publishedId !== undefined) {
            records.set(`artist:${record.publishedId}`, record);
        }
    }

    function addDraftSong(song: ThemeEdge["song"], draft: ThemeEdge["songSubmission"]) {
        if (!draft || records.has(draftKey("song", draft.id))) {
            return;
        }

        const record = create({
            key: draftKey("song", draft.id),
            kind: "song",
            draftInput: { draftId: draft.id },
            title: `Song · ${titled(song ?? draft)?.label}`,
            publishedId: song?.id,
            blockedReason: waitForAnime,
            fields: [
                field("title.romaji", "Romaji title", song?.title.romaji, draft.title.romaji, !song),
                field("title.native", "Native title", song?.title.native, draft.title.native, !song),
            ],
        });

        place("songs", "Songs", record.key, record);

        if (record.publishedId !== undefined) {
            records.set(`song:${record.publishedId}`, record);
        }
    }

    function themeBlockKey(theme?: { id: number } | null, draft?: { id: number } | null) {
        const themeRecord = draft
            ? records.get(`theme-draft:${draft.id}`)
            : records.get(`theme-published:${theme?.id}`);

        return themeRecord ? { key: themeRecord.key, record: themeRecord } : undefined;
    }

    function addThemes() {
        for (const { id: comparisonId, theme, submission: edge } of submission.themes) {
            const draft = edge.themeSubmission;
            const savedGroup = edge.groupSubmission && progress[draftKey("group", edge.groupSubmission.id)];
            const record = create({
                key: `theme:${edge.id}`,
                kind: "theme",
                comparisonId,
                draftInput: { comparisonId },
                title: `Theme · ${theme?.slug || draft?.slug || "New theme"}`,
                publishedId: theme?.id,
                blockedReason: waitForAnime,
                fields: [
                    field("slug", "Slug", theme?.slug, draft?.slug, true),
                    field("type", "Type", theme?.type, draft?.type, true),
                    field("sequence", "Sequence", theme?.sequence, draft?.sequence),
                    relation(
                        "songId",
                        "Song",
                        "song",
                        songChoice(theme?.song),
                        songChoice(edge.song),
                        titled(edge.songSubmission),
                    ),
                    relation(
                        "groupId",
                        "Group",
                        "group",
                        named(theme?.group),
                        named(edge.group),
                        named(edge.groupSubmission),
                    ),
                ],
                themeGroupSlugs: {
                    ...(theme?.group ? { [theme.group.id]: theme.group.slug } : {}),
                    ...(edge.group ? { [edge.group.id]: edge.group.slug } : {}),
                    ...(savedGroup && typeof savedGroup.values.slug === "string"
                        ? { [savedGroup.id]: savedGroup.values.slug }
                        : {}),
                },
                pendingThemeGroupSlug: edge.groupSubmission?.slug,
            });

            if (record.publishedId === undefined) {
                record.createInput = { animeId };
            }

            place("themes", "Themes", record.key, record);

            if (theme) records.set(`theme-published:${theme.id}`, record);
            if (draft) records.set(`theme-draft:${draft.id}`, record);

            addDraftSong(edge.song, edge.songSubmission);

            if (edge.groupSubmission && !records.has(draftKey("group", edge.groupSubmission.id))) {
                const group = edge.groupSubmission;
                const groupRecord = create({
                    key: draftKey("group", group.id),
                    kind: "group",
                    draftInput: { draftId: group.id },
                    title: `Group · ${edge.group?.name || group.name || "New group"}`,
                    publishedId: edge.group?.id,
                    blockedReason: waitForAnime,
                    fields: [
                        field("name", "Name", edge.group?.name, group.name, true),
                        field("slug", "Slug", edge.group?.slug, group.slug, true),
                    ],
                });

                place("themes", "Groups", groupRecord.key, groupRecord);
            }
        }
    }

    function themeParent(
        group: string,
        theme: { id: number; slug: string | null } | null | undefined,
        draft: { id: number; slug: string | null } | null | undefined,
    ) {
        const parent = themeBlockKey(theme, draft);
        const themeId = theme?.id ?? parent?.record.publishedId;
        const identity = draft ? `draft:${draft.id}` : `published:${theme?.id}`;

        return {
            group,
            blockKey: parent?.key ?? `theme-context:${identity}`,
            blockTitle: parent ? undefined : `Theme · ${draft?.slug || theme?.slug || "Unknown"}`,
            themeId,
            blockedReason: waitForAnime ?? (themeId === undefined ? "Save the theme first." : undefined),
        };
    }

    function addEntries() {
        for (const { id: comparisonId, theme, entry, submission: edge } of submission.entries) {
            const draft = edge.entrySubmission;
            const parent = themeParent("Entries", theme, edge.themeSubmission);
            const record = create({
                key: `entry:${edge.id}`,
                kind: "entry",
                comparisonId,
                draftInput: { comparisonId, themeSubmissionId: edge.themeSubmission?.id ?? null },
                title: `Entry · Version ${entry?.version ?? draft?.version ?? "new"}`,
                publishedId: entry?.id,
                blockedReason: parent.blockedReason,
                fields: [
                    field("version", "Version", entry?.version, draft?.version, true),
                    field("episodes", "Episodes", entry?.episodes, draft?.episodes),
                    field("notes", "Notes", entry?.notes, draft?.notes),
                    field("nsfw", "NSFW", entry?.nsfw, draft?.nsfw),
                    field("spoiler", "Spoiler", entry?.spoiler, draft?.spoiler),
                ],
            });

            if (record.publishedId === undefined) {
                record.createInput = { themeId: parent.themeId };
            }

            place("themes", parent.group, parent.blockKey, record, parent.blockTitle);

            if (entry) records.set(`entry-published:${entry.id}`, record);
            if (draft) records.set(`entry-draft:${draft.id}`, record);
        }
    }

    function addThemeStaffs() {
        for (const { id: comparisonId, theme, themeStaff: current, submission: edge } of submission.themeStaffs) {
            const parent = themeParent("Theme staff", theme, edge.themeSubmission);
            const name = edge.artist?.name.main || edge.artistSubmission?.name.main || current?.artist.name.main;
            const record = create({
                key: `themeStaff:${edge.id}`,
                kind: "themeStaff",
                comparisonId,
                draftInput: { comparisonId, themeSubmissionId: edge.themeSubmission?.id ?? null },
                title: `Staff · ${name || "New credit"}`,
                publishedId: current?.id,
                blockedReason: parent.blockedReason,
                fields: [
                    relation(
                        "artistId",
                        "Artist",
                        "artist",
                        artistChoice(current?.artist, current?.artist),
                        artistChoice(edge.artist, edge.artist),
                        artistChoice(edge.artistSubmission),
                        true,
                    ),
                    field("role", "Role", current?.role, edge.role, true),
                    field("alias", "Alias", current?.alias, edge.alias),
                    field("relevance", "Relevance", current?.relevance, edge.relevance),
                ],
            });

            if (record.publishedId === undefined) {
                record.createInput = { themeId: parent.themeId };
            }

            place("themes", parent.group, parent.blockKey, record, parent.blockTitle);
            addDraftArtist("artist", edge.artist, edge.artistSubmission);
        }
    }

    function addSongStaffs() {
        for (const { id: comparisonId, songStaff: current, submission: edge } of submission.songStaffs) {
            addDraftSong(edge.song, edge.songSubmission);

            const song = edge.song ?? current?.song;
            const name = current?.artist.name.main || edge.artistSubmission?.name.main || edge.artist?.name.main;
            const record = create({
                key: `songStaff:${edge.id}`,
                kind: "songStaff",
                comparisonId,
                draftInput: { comparisonId },
                title: `Staff · ${name || "New credit"}`,
                subtitle: `Song · ${titled(song ?? edge.songSubmission)?.label || "Unknown"}`,
                publishedId: current?.id,
                blockedReason: waitForAnime,
                fields: [
                    relation(
                        "songId",
                        "Song",
                        "song",
                        songChoice(current?.song),
                        songChoice(edge.song),
                        titled(edge.songSubmission),
                        true,
                    ),
                    relation(
                        "artistId",
                        "Artist",
                        "artist",
                        artistChoice(current?.artist, current?.artist),
                        artistChoice(edge.artist, edge.artist),
                        artistChoice(edge.artistSubmission),
                        true,
                    ),
                    relation(
                        "memberId",
                        "Member",
                        "artist",
                        artistChoice(current?.member, current?.member),
                        artistChoice(edge.member, edge.member),
                        artistChoice(edge.memberSubmission),
                    ),
                    field("role", "Role", current?.role, edge.role, true),
                    field("alias", "Alias", current?.alias, edge.alias),
                    field("as", "As", current?.as, edge.as),
                    field("memberAlias", "Member alias", current?.memberAlias, edge.memberAlias),
                    field("memberAs", "Member as", current?.memberAs, edge.memberAs),
                    field("relevance", "Relevance", current?.relevance, edge.relevance),
                ],
            });

            place("songs", "Song staff", record.key, record);
            addDraftArtist("artist", edge.artist, edge.artistSubmission);
            addDraftArtist("member", edge.member, edge.memberSubmission);
        }
    }

    function addArtistMembers() {
        for (const { id: comparisonId, artistMember: current, submission: edge } of submission.artistMembers) {
            const artist = edge.artist?.name.main || edge.artistSubmission?.name.main || current?.artist.name.main;
            const member = edge.member?.name.main || edge.memberSubmission?.name.main || current?.member.name.main;
            const owner = draftArtistRecord(edge.artistSubmission) ?? artistRecord(edge.artist);
            const record = create({
                key: `artistMember:${edge.id}`,
                kind: "artistMember",
                comparisonId,
                draftInput: { comparisonId },
                title: `Member · ${owner ? "" : `${artist || "Artist"} · `}${member || "New member"}`,
                publishedId: current?.id,
                blockedReason: waitForAnime,
                fields: [
                    relation(
                        "artistId",
                        "Artist",
                        "artist",
                        artistChoice(current?.artist, current?.artist),
                        artistChoice(edge.artist, edge.artist),
                        artistChoice(edge.artistSubmission),
                        true,
                    ),
                    relation(
                        "memberId",
                        "Member",
                        "artist",
                        artistChoice(current?.member, current?.member),
                        artistChoice(edge.member, edge.member),
                        artistChoice(edge.memberSubmission),
                        true,
                    ),
                    field("alias", "Alias", current?.alias, edge.alias),
                    field("as", "As", current?.as, edge.as),
                    field("notes", "Notes", current?.notes, edge.notes),
                    field("relevance", "Relevance", current?.relevance, edge.relevance),
                ],
            });

            place(...layout.member, record.key, record);
            addDraftArtist("artist", edge.artist, edge.artistSubmission);
            addDraftArtist("member", edge.member, edge.memberSubmission);
        }
    }

    function addSeries() {
        for (const { id: comparisonId, animeSeries: current, submission: edge } of submission.series) {
            const draft = edge.seriesSubmission;
            const record = create({
                key: `animeSeries:${edge.id}`,
                kind: "animeSeries",
                comparisonId,
                draftInput: { comparisonId },
                title: `Series link · ${titled(edge.series ?? draft ?? current?.series)?.label || "Series"}`,
                publishedId: current?.id,
                blockedReason: waitForAnime,
                fields: [
                    relation(
                        "seriesId",
                        "Series",
                        "series",
                        titled(current?.series),
                        titled(edge.series),
                        titled(draft),
                        true,
                    ),
                ],
            });

            if (record.publishedId === undefined) {
                record.createInput = { animeId };
            }

            place("series", "Series", record.key, record);

            if (draft && !records.has(draftKey("series", draft.id))) {
                attach(
                    record,
                    create({
                        key: draftKey("series", draft.id),
                        kind: "series",
                        draftInput: { draftId: draft.id },
                        title: `Series · ${titled(edge.series ?? draft)?.label}`,
                        publishedId: edge.series?.id,
                        blockedReason: waitForAnime,
                        fields: [
                            field("title.romaji", "Romaji title", edge.series?.title.romaji, draft.title.romaji, true),
                            field("slug", "Slug", edge.series?.slug, draft.slug, true),
                        ],
                    }),
                );
            }
        }
    }

    function addStudios() {
        for (const { id: comparisonId, animeStudio: current, submission: edge } of submission.studios) {
            const draft = edge.studioSubmission;
            const record = create({
                key: `animeStudio:${edge.id}`,
                kind: "animeStudio",
                comparisonId,
                draftInput: { comparisonId },
                title: `Studio link · ${named(edge.studio ?? draft ?? current?.studio)?.label || "Studio"}`,
                publishedId: current?.id,
                blockedReason: waitForAnime,
                fields: [
                    relation(
                        "studioId",
                        "Studio",
                        "studio",
                        studioChoice(current?.studio),
                        studioChoice(edge.studio),
                        named(draft),
                        true,
                    ),
                ],
            });

            if (record.publishedId === undefined) {
                record.createInput = { animeId };
            }

            place("studios", "Studios", record.key, record);

            const linkedStudioId = edge.studio?.id ?? current?.studio.id;

            if (linkedStudioId !== undefined) {
                records.set(`studio-link:${linkedStudioId}`, record);
            }

            if (draft && !records.has(draftKey("studio", draft.id))) {
                const draftRecord = create({
                    key: draftKey("studio", draft.id),
                    kind: "studio",
                    draftInput: { draftId: draft.id },
                    title: `Studio · ${edge.studio?.name || draft.name || "Unnamed"}`,
                    publishedId: edge.studio?.id,
                    blockedReason: waitForAnime,
                    fields: [
                        field("name", "Name", edge.studio?.name, draft.name, true),
                        field("slug", "Slug", edge.studio?.slug, draft.slug, true),
                    ],
                });

                attach(record, draftRecord);
                records.set(`studio-link-draft:${draft.id}`, record);
            }
        }
    }

    function addSynonyms() {
        for (const { id: comparisonId, synonym, submission: edge } of submission.synonyms) {
            const isArtistSynonym = !!edge.artist || !!edge.artistSubmission;
            const owner = draftArtistRecord(edge.artistSubmission) ?? artistRecord(edge.artist);
            const artistId = edge.artist?.id ?? owner?.publishedId;
            const artistName = edge.artist?.name.main || edge.artistSubmission?.name.main;
            const prefix = artistName && !owner ? `${artistName} · ` : "";
            const record = create({
                key: `synonym:${edge.id}`,
                kind: "synonym",
                comparisonId,
                draftInput: { comparisonId },
                title: `Synonym · ${prefix}${synonym?.text || edge.synonymSubmission?.text || "New synonym"}`,
                publishedId: synonym?.id,
                blockedReason:
                    waitForAnime ??
                    (edge.artistSubmission && artistId === undefined ? "Save the artist first." : undefined),
                fields: [
                    field("text", "Text", synonym?.text, edge.synonymSubmission?.text, true),
                    field("language", "Language", synonym?.language, edge.synonymSubmission?.language),
                ],
            });

            if (record.publishedId === undefined) {
                record.createInput = { entity: artistId !== undefined ? { artist: artistId } : { anime: animeId } };
            }

            if (owner) {
                attach(owner, record);
            } else if (isArtistSynonym) {
                place("songs", "Artist resources & synonyms", record.key, record);
            } else {
                place("anime", "Synonyms", record.key, record);
            }
        }
    }

    function addResources() {
        for (const comparison of submission.resources) {
            const { id: comparisonId, resource, entry, submission: edge } = comparison;
            const draft = edge.resourceSubmission;
            const ownerKind = resourceOwner(comparison);
            const owner = {
                artist: () => draftArtistRecord(edge.artistSubmission) ?? artistRecord(edge.artist),
                studio: () => undefined,
                song: () =>
                    (edge.songSubmission && records.get(draftKey("song", edge.songSubmission.id))) ||
                    (edge.song ? records.get(`song:${edge.song.id}`) : undefined),
                entry: () =>
                    (edge.entrySubmission && records.get(`entry-draft:${edge.entrySubmission.id}`)) ||
                    (entry ? records.get(`entry-published:${entry.id}`) : undefined),
                anime: () => undefined,
            }[ownerKind]();
            const studioDraft = edge.studioSubmission && records.get(draftKey("studio", edge.studioSubmission.id));
            const entity = {
                artist: { artist: edge.artist?.id ?? owner?.publishedId },
                studio: { studio: edge.studio?.id ?? studioDraft?.publishedId },
                song: { song: edge.song?.id ?? owner?.publishedId },
                entry: { entry: entry?.id ?? owner?.publishedId },
                anime: { anime: animeId },
            }[ownerKind];
            const ownerLabel =
                edge.artist?.name.main ||
                edge.artistSubmission?.name.main ||
                edge.studio?.name ||
                edge.studioSubmission?.name ||
                titled(edge.song ?? edge.songSubmission)?.label ||
                entry?.theme.slug ||
                "Anime";
            const prefix = !owner && ownerKind !== "anime" && ownerKind !== "studio" ? `${ownerLabel} · ` : "";
            const record = create({
                key: `resource:${edge.id}`,
                kind: "resource",
                comparisonId,
                draftInput: { comparisonId },
                title: `Resource · ${prefix}${resource?.site || draft?.site || "New resource"}`,
                subtitle: ownerKind === "studio" ? `Studio · ${ownerLabel}` : undefined,
                publishedId: resource?.id,
                blockedReason:
                    waitForAnime ??
                    (Object.values(entity).every((id) => id === undefined)
                        ? "Save the related record first."
                        : undefined),
                fields: [
                    field("site", "Site", resource?.site, draft?.site, true),
                    field("link", "Link", resource?.link, draft?.link, true),
                    field("externalId", "External ID", resource?.externalId, draft?.externalId),
                    field("as", "As", resource?.as, draft?.as),
                ],
            });

            if (record.publishedId === undefined) {
                record.createInput = { entity };
            }

            if (ownerKind === "studio") {
                const link =
                    (edge.studioSubmission && records.get(`studio-link-draft:${edge.studioSubmission.id}`)) ||
                    (edge.studio ? records.get(`studio-link:${edge.studio.id}`) : undefined);

                if (link) {
                    attach(link, record);
                } else {
                    place("studios", "Resources", record.key, record);
                }
            } else if (owner) {
                attach(owner, record);
            } else {
                const group = {
                    anime: ["anime", "Resources"],
                    entry: ["themes", "Entry resources"],
                    song: ["songs", "Song resources"],
                    artist: ["songs", "Artist resources & synonyms"],
                    studio: ["studios", "Resources"],
                }[ownerKind];

                place(group[0], group[1], record.key, record);
            }
        }
    }

    addThemes();
    addEntries();
    addThemeStaffs();
    addSongStaffs();
    addArtistMembers();
    addSeries();
    addStudios();
    addSynonyms();
    addResources();

    const sections = definitions
        .map(({ key, label, groups }) => {
            const sectionGroups = groups
                .map((group) => ({
                    label: group,
                    blocks: [...placements.values()]
                        .filter((placement) => placement.section === key && placement.group === group)
                        .map((placement) => placement.block),
                }))
                .filter((group) => group.blocks.length > 0);
            const count = sectionGroups.reduce(
                (total, group) => total + group.blocks.reduce((sum, block) => sum + block.records.length, 0),
                0,
            );

            return { key, label, groups: sectionGroups, count };
        })
        .filter((section) => section.groups.length > 0);

    return { root, sections };
}

export function keepAnimeIndependentProgress(submission: ReviewSubmission, progress: ReviewProgress): ReviewProgress {
    const independentKeys = new Set([
        ...submission.songStaffs.map(({ submission }) => `songStaff:${submission.id}`),
        ...submission.artistMembers.map(({ submission }) => `artistMember:${submission.id}`),
        ...submission.synonyms
            .filter(({ submission }) => submission.artist || submission.artistSubmission)
            .map(({ submission }) => `synonym:${submission.id}`),
        ...submission.resources
            .filter((comparison) => ["artist", "studio", "song"].includes(resourceOwner(comparison)))
            .map(({ submission }) => `resource:${submission.id}`),
    ]);

    return Object.fromEntries(
        Object.entries(progress).filter(([key]) => key.startsWith("draft:") || independentKeys.has(key)),
    );
}
