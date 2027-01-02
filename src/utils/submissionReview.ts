import type { ARTIST_SUMMARY_CARD_ARTIST } from "@/components/card/ArtistSummaryCard";
import type { SONG_SUMMARY_CARD_SONG } from "@/components/card/SongSummaryCard";
import type { STUDIO_SUMMARY_CARD_STUDIO } from "@/components/card/StudioSummaryCard";
import type { FragmentType } from "@/graphql/generated";
import type { SubmissionChangeStatus, SubmissionReviewQuery, SubmissionType } from "@/graphql/generated/graphql";
import { groupReviewPanels } from "@/utils/reviewPanels";

export type ReviewSubmission = NonNullable<SubmissionReviewQuery["submission"]>;

export type ReviewValue = string | number | boolean | null;
export type ReviewValues = Record<string, ReviewValue>;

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
    changeId?: number;
    draftInput?: Record<string, unknown>;
    themeGroupSlugs?: Record<number, string>;
    pendingThemeGroupSlug?: string | null;
    status?: SubmissionChangeStatus;
    review?: { id: number };
    root?: boolean;
    panels?: Record<string, ReviewPanel>;
}

export type ReviewImageChange = ReviewSubmission["images"][number];

export interface ReviewPanel {
    key: string;
    kind: "song" | "artist" | "studio";
    title: string;
    draft: boolean;
    records: Array<ReviewRecord>;
    images: Array<ReviewImageChange>;
}

export interface ReviewBlock {
    key: string;
    title?: string;
    records: Array<ReviewRecord>;
    panels?: Array<ReviewPanel>;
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
    images: Array<ReviewImageChange>;
}

interface ReviewLayout {
    sections: Array<{ key: string; label: string; groups: Array<string> }>;
    draftArtist: (kind: "artist" | "member") => [section: string, group: string];
    member: [section: string, group: string];
    artistExtras: [section: string, group: string];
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
    { key: "members", label: "Members", groups: ["Members", "New artists", "Artist resources & synonyms"] },
];

const REVIEW_LAYOUTS: Record<SubmissionType, ReviewLayout> = {
    ANIME: {
        sections: ANIME_SECTIONS,
        draftArtist: () => ["songs", "Artists"],
        member: ["songs", "Artist members"],
        artistExtras: ["songs", "Artist resources & synonyms"],
    },
    ARTIST: {
        sections: ARTIST_SECTIONS,
        draftArtist: (kind) => (kind === "member" ? ["members", "New artists"] : ["artist", "Artist details"]),
        member: ["members", "Members"],
        artistExtras: ["members", "Artist resources & synonyms"],
    },
};

type ThemeChange = ReviewSubmission["themes"][number];
type ResourceChange = ReviewSubmission["resources"][number];
type ArtistReference = { id: number; slug?: string | null; name: { main: string | null } };
type Change = { id: number; status: SubmissionChangeStatus; parentId?: number | null };
export type Placement = [section: string, group: string];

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

function songChoice(song?: ThemeChange["song"]): ReviewEntityChoice | null {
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

function studioChoice(studio?: ReviewSubmission["studios"][number]["studio"]): ReviewEntityChoice | null {
    return studio ? { ...named(studio)!, studio } : null;
}

const RESOURCE_PLACEMENTS: Record<Exclude<ReturnType<typeof resourceOwner>, "artist">, Placement> = {
    anime: ["anime", "Resources"],
    entry: ["themes", "Entry resources"],
    song: ["songs", "Song resources"],
    studio: ["studios", "Resources"],
};

function resourceOwner(edge: ResourceChange) {
    if (edge.artist || edge.artistSubmission) return "artist";
    if (edge.studio || edge.studioSubmission) return "studio";
    if (edge.song || edge.songSubmission) return "song";
    if (edge.entry || edge.entrySubmission) return "entry";
    return "anime";
}

export function buildSubmissionReview(submission: ReviewSubmission): SubmissionReviewPlan {
    const layout = REVIEW_LAYOUTS[submission.type];
    const placed: Array<{ record: ReviewRecord; parentId?: number | null; placement: Placement }> = [];
    const byChange = new Map<number, ReviewRecord>();
    const rootChange = submission.rootChange;

    function add(record: ReviewRecord, placement: Placement, parentId?: number | null) {
        placed.push({ record, parentId, placement });

        if (record.changeId !== undefined) {
            byChange.set(record.changeId, record);
        }

        return record;
    }

    function parentOf(edge: Change) {
        return edge.parentId ? byChange.get(edge.parentId) : undefined;
    }

    function change(edge: Change) {
        return { changeId: edge.id, draftInput: { changeId: edge.id }, status: edge.status, review: { id: edge.id } };
    }

    function relation(
        path: string,
        label: string,
        kind: RelationKind,
        current: ReviewEntityChoice | null,
        proposed: ReviewEntityChoice | null,
        draft: ReviewEntityChoice | null,
        published: ReviewEntityChoice | null,
        required = false,
    ): ReviewField {
        const resolved = proposed ?? published;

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

    function onlyChangedFields(fields: Array<ReviewField>, isEdit: boolean) {
        if (!isEdit) {
            return { fields };
        }

        const visibleFields = submission.changedFields.filter((path) => fields.some((field) => field.path === path));

        return { fields: fields.filter((field) => visibleFields.includes(field.path)), visibleFields };
    }

    function animeRoot(): ReviewRecord {
        const current = submission.anime;
        const draft = rootChange?.animeSubmission;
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

        return {
            key: "anime",
            kind: "anime",
            title: "Anime details",
            publishedId: current?.id,
            root: true,
            ...(rootChange ? { ...change(rootChange), draftInput: {} } : {}),
            ...onlyChangedFields(fields, !!current),
        };
    }

    function artistRoot(): ReviewRecord {
        const current = submission.artist;
        const draft = rootChange?.artistSubmission;
        const fields = [
            field("name.main", "Name", current?.name.main, draft?.name.main, true),
            field("name.native", "Native name", current?.name.native, draft?.name.native),
            field("slug", "Slug", current?.slug, draft?.slug, true),
            field("information", "Information", current?.information, draft?.information),
        ];

        return {
            key: "artist",
            kind: "artist",
            title: "Artist details",
            publishedId: current?.id,
            root: true,
            ...(rootChange ? change(rootChange) : {}),
            ...onlyChangedFields(fields, !!current),
        };
    }

    const root = submission.type === "ANIME" ? animeRoot() : artistRoot();

    if (rootChange || root.fields.length > 0) {
        add(root, [layout.sections[0].key, layout.sections[0].groups[0]]);
    }
    const animeId = submission.type === "ANIME" ? root.publishedId : undefined;
    const waitForAnime =
        submission.type === "ANIME" && root.publishedId === undefined ? "Save the anime first." : undefined;

    for (const edge of submission.songs) {
        const { song } = edge;
        const draft = edge.songSubmission;

        add(
            {
                key: `song:${edge.id}`,
                kind: "song",
                ...change(edge),
                title: `Song · ${titled(song ?? draft)?.label}`,
                publishedId: song?.id,
                blockedReason: waitForAnime,
                fields: [
                    field("title.romaji", "Romaji title", song?.title.romaji, draft?.title.romaji, !song),
                    field("title.native", "Native title", song?.title.native, draft?.title.native, !song),
                ],
            },
            ["songs", "Songs"],
        );
    }

    const members = new Set(
        [...submission.songStaffs, ...submission.artistMembers].flatMap(({ memberSubmission }) =>
            memberSubmission ? [memberSubmission.id] : [],
        ),
    );

    for (const edge of submission.artists) {
        const { artist } = edge;
        const draft = edge.artistSubmission;
        const kind = draft && members.has(draft.id) ? "member" : "artist";

        add(
            {
                key: `artist:${edge.id}`,
                kind,
                ...change(edge),
                title: `Artist · ${artist?.name.main || draft?.name.main || "Unnamed"}`,
                publishedId: artist?.id,
                blockedReason: waitForAnime,
                fields: [
                    field("name.main", "Name", artist?.name.main, draft?.name.main, true),
                    field("name.native", "Native name", artist?.name.native, draft?.name.native, !artist),
                    field("slug", "Slug", artist?.slug, draft?.slug, true),
                    field("information", "Information", artist?.information, draft?.information),
                ],
            },
            layout.draftArtist(kind),
        );
    }

    for (const edge of submission.groups) {
        const { group } = edge;
        const draft = edge.groupSubmission;

        add(
            {
                key: `group:${edge.id}`,
                kind: "group",
                ...change(edge),
                title: `Group · ${group?.name || draft?.name || "New group"}`,
                publishedId: group?.id,
                blockedReason: waitForAnime,
                fields: [
                    field("name", "Name", group?.name, draft?.name, true),
                    field("slug", "Slug", group?.slug, draft?.slug, true),
                ],
            },
            ["themes", "Groups"],
        );
    }

    for (const edge of submission.series) {
        const { series } = edge;
        const draft = edge.seriesSubmission;

        add(
            {
                key: `series:${edge.id}`,
                kind: "series",
                ...change(edge),
                title: `Series · ${titled(series ?? draft)?.label}`,
                publishedId: series?.id,
                blockedReason: waitForAnime,
                fields: [
                    field("title.romaji", "Romaji title", series?.title.romaji, draft?.title.romaji, true),
                    field("slug", "Slug", series?.slug, draft?.slug, true),
                ],
            },
            ["series", "Series"],
        );
    }

    for (const edge of submission.studios) {
        const { studio } = edge;
        const draft = edge.studioSubmission;

        add(
            {
                key: `studio:${edge.id}`,
                kind: "studio",
                ...change(edge),
                title: `Studio · ${studio?.name || draft?.name || "Unnamed"}`,
                publishedId: studio?.id,
                blockedReason: waitForAnime,
                fields: [
                    field("name", "Name", studio?.name, draft?.name, true),
                    field("slug", "Slug", studio?.slug, draft?.slug, true),
                ],
            },
            ["studios", "Studios"],
        );
    }

    const themeChanges = new Map<number, number>();
    const draftThemeChanges = new Map<number, number>();

    for (const edge of submission.themes) {
        const { theme } = edge;

        const draft = edge.themeSubmission;

        if (theme) {
            themeChanges.set(theme.id, edge.id);
        }
        if (draft) {
            draftThemeChanges.set(draft.id, edge.id);
        }

        const group = named(edge.groupChange?.group);
        const record: ReviewRecord = {
            key: `theme:${edge.id}`,
            kind: "theme",
            ...change(edge),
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
                    songChoice(edge.songChange?.song),
                ),
                relation(
                    "groupId",
                    "Group",
                    "group",
                    named(theme?.group),
                    named(edge.group),
                    named(edge.groupSubmission),
                    group,
                ),
            ],
            themeGroupSlugs: {
                ...(theme?.group ? { [theme.group.id]: theme.group.slug } : {}),
                ...(edge.group ? { [edge.group.id]: edge.group.slug } : {}),
                ...(group?.slug ? { [group.id]: group.slug } : {}),
            },
            pendingThemeGroupSlug: edge.groupSubmission?.slug,
        };

        if (record.publishedId === undefined) {
            record.createInput = { animeId };
        }

        add(record, ["themes", "Themes"]);
    }

    function themeContext(
        edge: Change & {
            theme?: { id: number; slug: string | null } | null;
            themeSubmission?: { id: number } | null;
        },
    ) {
        const parentId =
            edge.parentId ??
            (edge.theme && themeChanges.get(edge.theme.id)) ??
            (edge.themeSubmission && draftThemeChanges.get(edge.themeSubmission.id));

        const parent = parentId != null ? byChange.get(parentId) : undefined;
        const themeId = edge.theme?.id ?? parent?.publishedId;

        return {
            parentId,
            themeId,
            subtitle: parent ? undefined : `Theme · ${edge.theme?.slug || "Unknown"}`,
            blockedReason: waitForAnime ?? (themeId === undefined ? "Save the theme first." : undefined),
        };
    }

    for (const edge of submission.entries) {
        const { entry } = edge;
        const draft = edge.entrySubmission;
        const context = themeContext(edge);
        const record: ReviewRecord = {
            key: `entry:${edge.id}`,
            kind: "entry",
            ...change(edge),
            draftInput: { changeId: edge.id, themeSubmissionId: edge.themeSubmission?.id ?? null },
            title: `Entry · Version ${entry?.version ?? draft?.version ?? "new"}`,
            subtitle: context.subtitle,
            publishedId: entry?.id,
            blockedReason: context.blockedReason,
            fields: [
                field("version", "Version", entry?.version, draft?.version, true),
                field("episodes", "Episodes", entry?.episodes, draft?.episodes),
                field("notes", "Notes", entry?.notes, draft?.notes),
                field("nsfw", "NSFW", entry?.nsfw, draft?.nsfw),
                field("spoiler", "Spoiler", entry?.spoiler, draft?.spoiler),
            ],
        };

        if (record.publishedId === undefined) {
            record.createInput = { themeId: context.themeId };
        }

        add(record, ["themes", "Entries"], context.parentId);
    }

    for (const edge of submission.themeStaffs) {
        const { themeStaff: current } = edge;
        const context = themeContext(edge);
        const name = edge.artist?.name.main || edge.artistSubmission?.name.main || current?.artist.name.main;
        const record: ReviewRecord = {
            key: `themeStaff:${edge.id}`,
            kind: "themeStaff",
            ...change(edge),
            draftInput: { changeId: edge.id, themeSubmissionId: edge.themeSubmission?.id ?? null },
            title: `Staff · ${name || "New credit"}`,
            subtitle: context.subtitle,
            publishedId: current?.id,
            blockedReason: context.blockedReason,
            fields: [
                relation(
                    "artistId",
                    "Artist",
                    "artist",
                    artistChoice(current?.artist, current?.artist),
                    artistChoice(edge.artist, edge.artist),
                    artistChoice(edge.artistSubmission),
                    artistChoice(edge.artistChange?.artist, edge.artistChange?.artist),
                    true,
                ),
                field("role", "Role", current?.role, edge.role, true),
                field("alias", "Alias", current?.alias, edge.alias),
                field("relevance", "Relevance", current?.relevance, edge.relevance),
            ],
        };

        if (record.publishedId === undefined) {
            record.createInput = { themeId: context.themeId };
        }

        add(record, ["themes", "Theme staff"], context.parentId);
    }

    for (const edge of submission.songStaffs) {
        const { songStaff: current } = edge;
        const song = edge.song ?? current?.song;
        const name = current?.artist.name.main || edge.artistSubmission?.name.main || edge.artist?.name.main;

        add(
            {
                key: `songStaff:${edge.id}`,
                kind: "songStaff",
                ...change(edge),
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
                        songChoice(edge.songChange?.song),
                        true,
                    ),
                    relation(
                        "artistId",
                        "Artist",
                        "artist",
                        artistChoice(current?.artist, current?.artist),
                        artistChoice(edge.artist, edge.artist),
                        artistChoice(edge.artistSubmission),
                        artistChoice(edge.artistChange?.artist, edge.artistChange?.artist),
                        true,
                    ),
                    relation(
                        "memberId",
                        "Member",
                        "artist",
                        artistChoice(current?.member, current?.member),
                        artistChoice(edge.member, edge.member),
                        artistChoice(edge.memberSubmission),
                        artistChoice(edge.memberChange?.artist, edge.memberChange?.artist),
                    ),
                    field("role", "Role", current?.role, edge.role, true),
                    field("alias", "Alias", current?.alias, edge.alias),
                    field("as", "As", current?.as, edge.as),
                    field("memberAlias", "Member alias", current?.memberAlias, edge.memberAlias),
                    field("memberAs", "Member as", current?.memberAs, edge.memberAs),
                    field("relevance", "Relevance", current?.relevance, edge.relevance),
                ],
            },
            ["songs", "Song staff"],
        );
    }

    for (const edge of submission.artistMembers) {
        const { artistMember: current } = edge;
        const artist = edge.artist?.name.main || edge.artistSubmission?.name.main || current?.artist.name.main;
        const member = edge.member?.name.main || edge.memberSubmission?.name.main || current?.member.name.main;

        add(
            {
                key: `artistMember:${edge.id}`,
                kind: "artistMember",
                ...change(edge),
                title: `Member · ${member || "New member"}`,
                subtitle: `Artist · ${artist || "Unknown"}`,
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
                        artistChoice(edge.artistChange?.artist, edge.artistChange?.artist),
                        true,
                    ),
                    relation(
                        "memberId",
                        "Member",
                        "artist",
                        artistChoice(current?.member, current?.member),
                        artistChoice(edge.member, edge.member),
                        artistChoice(edge.memberSubmission),
                        artistChoice(edge.memberChange?.artist, edge.memberChange?.artist),
                        true,
                    ),
                    field("alias", "Alias", current?.alias, edge.alias),
                    field("as", "As", current?.as, edge.as),
                    field("notes", "Notes", current?.notes, edge.notes),
                    field("relevance", "Relevance", current?.relevance, edge.relevance),
                ],
            },
            layout.member,
        );
    }

    for (const edge of submission.animeSeries) {
        const { animeSeries: current } = edge;
        const draft = edge.seriesSubmission;
        const record: ReviewRecord = {
            key: `animeSeries:${edge.id}`,
            kind: "animeSeries",
            ...change(edge),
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
                    titled(edge.seriesChange?.series),
                    true,
                ),
            ],
        };

        if (record.publishedId === undefined) {
            record.createInput = { animeId };
        }

        add(record, ["series", "Series"], edge.parentId);
    }

    for (const edge of submission.animeStudios) {
        const { animeStudio: current } = edge;
        const draft = edge.studioSubmission;
        const record: ReviewRecord = {
            key: `animeStudio:${edge.id}`,
            kind: "animeStudio",
            ...change(edge),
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
                    studioChoice(edge.studioChange?.studio),
                    true,
                ),
            ],
        };

        if (record.publishedId === undefined) {
            record.createInput = { animeId };
        }

        add(record, ["studios", "Studios"], edge.parentId);
    }

    for (const edge of submission.synonyms) {
        const { synonym } = edge;
        const parent = parentOf(edge);
        const isArtistSynonym = !!edge.artist || !!edge.artistSubmission;
        const artistId = edge.artist?.id ?? (isArtistSynonym ? parent?.publishedId : undefined);
        const artistName = edge.artist?.name.main || edge.artistSubmission?.name.main;
        const prefix = artistName && !parent ? `${artistName} · ` : "";
        const record: ReviewRecord = {
            key: `synonym:${edge.id}`,
            kind: "synonym",
            ...change(edge),
            title: `Synonym · ${prefix}${synonym?.text || edge.synonymSubmission?.text || "New synonym"}`,
            publishedId: synonym?.id,
            blockedReason:
                waitForAnime ?? (isArtistSynonym && artistId === undefined ? "Save the artist first." : undefined),
            fields: [
                field("text", "Text", synonym?.text, edge.synonymSubmission?.text, true),
                field("language", "Language", synonym?.language, edge.synonymSubmission?.language),
            ],
        };

        if (record.publishedId === undefined) {
            record.createInput = { entity: isArtistSynonym ? { artist: artistId } : { anime: animeId } };
        }

        add(record, isArtistSynonym ? layout.artistExtras : ["anime", "Synonyms"], edge.parentId);
    }

    for (const edge of submission.resources) {
        const { resource, entry } = edge;
        const draft = edge.resourceSubmission;
        const parent = parentOf(edge);
        const ownerKind = resourceOwner(edge);
        const ownerId =
            {
                artist: edge.artist?.id,
                studio: edge.studio?.id,
                song: edge.song?.id,
                entry: entry?.id,
                anime: animeId,
            }[ownerKind] ?? (parent?.kind === "animeStudio" ? undefined : parent?.publishedId);
        const ownerLabel =
            edge.artist?.name.main ||
            edge.artistSubmission?.name.main ||
            edge.studio?.name ||
            edge.studioSubmission?.name ||
            titled(edge.song ?? edge.songSubmission)?.label ||
            entry?.theme.slug ||
            "Anime";
        const prefix = !parent && ownerKind !== "anime" ? `${ownerLabel} · ` : "";
        const record: ReviewRecord = {
            key: `resource:${edge.id}`,
            kind: "resource",
            ...change(edge),
            title: `Resource · ${prefix}${resource?.site || draft?.site || "New resource"}`,
            publishedId: resource?.id,
            blockedReason: waitForAnime ?? (ownerId === undefined ? "Save the related record first." : undefined),
            fields: [
                field("site", "Site", resource?.site, draft?.site, true),
                field("link", "Link", resource?.link, draft?.link, true),
                field("externalId", "External ID", resource?.externalId, draft?.externalId),
                field("as", "As", resource?.as, draft?.as),
            ],
        };

        if (record.publishedId === undefined) {
            record.createInput = { entity: { [ownerKind]: ownerId } };
        }

        const parentId =
            edge.parentId ?? (ownerKind === "entry" && entry ? themeChanges.get(entry.theme.id) : undefined);

        add(record, ownerKind === "artist" ? layout.artistExtras : RESOURCE_PLACEMENTS[ownerKind], parentId);
    }

    const related = groupReviewPanels(submission, root, byChange);

    const blocks = new Map<string, { placement: Placement; block: ReviewBlock }>(
        related.blocks.map(({ block, placement }) => [block.key, { block, placement }]),
    );

    const owners = new Map<ReviewRecord, ReviewRecord>();

    for (const { record, parentId, placement } of placed) {
        if (related.moved.has(record.key)) continue;

        const parent = parentId ? byChange.get(parentId) : undefined;
        const owner = parent ? (owners.get(parent) ?? parent) : record;

        owners.set(record, owner);

        const entry = blocks.get(owner.key) ?? { placement, block: { key: owner.key, records: [] } };

        entry.block.records.push(record);
        blocks.set(owner.key, entry);
    }

    const sections = layout.sections
        .map(({ key, label, groups }) => {
            const sectionGroups = groups
                .map((group) => ({
                    label: group,
                    blocks: [...blocks.values()]
                        .filter(({ placement }) => placement[0] === key && placement[1] === group)
                        .map(({ block }) => block),
                }))
                .filter((group) => group.blocks.length > 0);

            const changes = new Set<string>();
            const panels = new Set<string>();

            function countChanges(records: Array<ReviewRecord>, relatedPanels: Array<ReviewPanel> = []) {
                for (const record of records) {
                    changes.add(record.key);
                    countChanges([], Object.values(record.panels ?? {}));
                }

                for (const panel of relatedPanels) {
                    if (panels.has(panel.key)) {
                        continue;
                    }

                    panels.add(panel.key);
                    panel.images.forEach((image) => changes.add(`image:${image.id}`));
                    countChanges(panel.records);
                }
            }

            for (const group of sectionGroups) {
                for (const block of group.blocks) {
                    countChanges(block.records, block.panels);
                }
            }

            return { key, label, groups: sectionGroups, count: changes.size };
        })
        .filter((section) => section.groups.length > 0);

    return { root, sections, images: related.images };
}
