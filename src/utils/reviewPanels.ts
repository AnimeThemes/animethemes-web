import type {
    Placement,
    ReviewBlock,
    ReviewImageChange,
    ReviewPanel,
    ReviewRecord,
    ReviewSubmission,
} from "@/utils/submissionReview";

type Kind = ReviewPanel["kind"];
type Entity = {
    id: number;
    name?: string | { main: string | null } | null;
    title?: { romaji: string | null; native?: string | null };
};

interface Reference {
    published?: Entity | null;
    draft?: Entity | null;
    changeId?: number | null;
}

interface EntityPanel extends ReviewPanel {
    publishedId?: number;
}

function label(entity: Entity) {
    if (entity.title) {
        return entity.title.romaji || entity.title.native || "Untitled";
    }

    return (typeof entity.name === "object" ? entity.name?.main : entity.name) || "Unnamed";
}

export function groupReviewPanels(
    submission: ReviewSubmission,
    root: ReviewRecord,
    byChange: ReadonlyMap<number, ReviewRecord>,
) {
    const panels = new Set<EntityPanel>();
    const index = new Map<string, EntityPanel>();
    const attached = new Set<EntityPanel>();
    const moved = new Set<string>();
    const blocks: Array<{ placement: Placement; block: ReviewBlock }> = [];
    const images: Array<ReviewImageChange> = [];

    function keys(kind: Kind, { draft, published, changeId }: Reference) {
        return [
            changeId != null ? `${kind}:change:${changeId}` : undefined,
            draft ? `${kind}:draft:${draft.id}` : undefined,
            published ? `${kind}:published:${published.id}` : undefined,
        ].filter((key): key is string => key !== undefined);
    }

    function find(kind: Kind, reference: Reference) {
        return keys(kind, reference)
            .map((key) => index.get(key))
            .find((panel) => panel !== undefined);
    }

    function panelFor(kind: Kind, reference: Reference, record?: ReviewRecord) {
        const existing = find(kind, reference);

        if (existing) {
            return existing;
        }

        const entity = reference.draft ?? reference.published;
        if (!entity) {
            return undefined;
        }

        const [key, ...aliases] = keys(kind, reference);
        const panel: EntityPanel = {
            key,
            kind,
            title: record?.title ?? `${kind[0].toUpperCase()}${kind.slice(1)} · ${label(entity)}`,
            draft: !!reference.draft && !reference.published,
            publishedId: reference.published?.id,
            records: record ? [record] : [],
            images: [],
        };

        panels.add(panel);

        for (const alias of [key, ...aliases]) {
            index.set(alias, panel);
        }

        if (record) {
            moved.add(record.key);
        }

        return panel;
    }

    function attach(record: ReviewRecord, field: string, panel: EntityPanel | undefined) {
        if (!panel) {
            return;
        }

        (record.panels ??= {})[field] = panel;

        attached.add(panel);
    }

    function include(panel: EntityPanel | undefined, record: ReviewRecord | undefined) {
        if (!panel || !record) {
            return;
        }

        panel.records.push(record);
        moved.add(record.key);

        if (panel.publishedId === undefined || !record.createInput?.entity) {
            return;
        }

        record.createInput.entity = { [panel.kind]: panel.publishedId };
        if (root.publishedId !== undefined || submission.type !== "ANIME") {
            record.blockedReason = undefined;
        }
    }

    function isRootArtist(reference: Reference, parentId?: number | null) {
        return (
            submission.type === "ARTIST" &&
            ((parentId != null && parentId === root.changeId) ||
                (!!reference.published && reference.published.id === root.publishedId) ||
                (!!reference.draft && reference.draft.id === submission.rootChange?.artistSubmission?.id))
        );
    }

    for (const edge of submission.songs) {
        panelFor(
            "song",
            { published: edge.song, draft: edge.songSubmission, changeId: edge.id },
            byChange.get(edge.id),
        );
    }
    for (const edge of submission.artists) {
        panelFor(
            "artist",
            { published: edge.artist, draft: edge.artistSubmission, changeId: edge.id },
            byChange.get(edge.id),
        );
    }
    for (const edge of submission.studios) {
        panelFor(
            "studio",
            { published: edge.studio, draft: edge.studioSubmission, changeId: edge.id },
            byChange.get(edge.id),
        );
    }

    for (const edge of submission.songStaffs) {
        const record = byChange.get(edge.id);

        if (!record) {
            continue;
        }

        const song = panelFor("song", {
            published: edge.song ?? edge.songChange?.song ?? (edge.songSubmission ? null : edge.songStaff?.song),
            draft: edge.songSubmission,
            changeId: edge.songChange?.id,
        });

        include(song, record);
    }

    for (const edge of submission.artistMembers) {
        const reference = {
            published: edge.artist ?? edge.artistChange?.artist ?? edge.artistMember?.artist,
            draft: edge.artistSubmission,
            changeId: edge.artistChange?.id,
        };

        if (!isRootArtist(reference, edge.parentId)) {
            include(find("artist", reference), byChange.get(edge.id));
        }
    }

    for (const edge of submission.resources) {
        const artist = { published: edge.artist, draft: edge.artistSubmission, changeId: edge.parentId };

        if (isRootArtist(artist, edge.parentId)) {
            continue;
        }

        let panel: EntityPanel | undefined;
        if (edge.artist || edge.artistSubmission || find("artist", artist)) {
            panel = panelFor("artist", artist);
        } else if (edge.studio || edge.studioSubmission) {
            panel = panelFor("studio", {
                published: edge.studio,
                draft: edge.studioSubmission,
                changeId: edge.parentId,
            });
        } else if (edge.song || edge.songSubmission) {
            panel = panelFor("song", {
                published: edge.song,
                draft: edge.songSubmission,
                changeId: edge.parentId,
            });
        }

        include(panel, byChange.get(edge.id));
    }

    for (const edge of submission.synonyms) {
        const reference = { published: edge.artist, draft: edge.artistSubmission, changeId: edge.parentId };
        if (!isRootArtist(reference, edge.parentId) && (edge.artist || edge.artistSubmission)) {
            include(panelFor("artist", reference), byChange.get(edge.id));
        }
    }

    for (const image of submission.images) {
        const artist = {
            published: image.artist ?? image.artistChange?.artist,
            draft: image.artistSubmission,
            changeId: image.artistChange?.id ?? image.parentId,
        };
        const studio = {
            published: image.studio ?? image.studioChange?.studio,
            draft: image.studioSubmission,
            changeId: image.studioChange?.id ?? image.parentId,
        };
        let panel: EntityPanel | undefined;
        if (studio.published || studio.draft || find("studio", studio)) {
            panel = panelFor("studio", studio);
        } else if (
            !isRootArtist(artist, image.parentId) &&
            (artist.published || artist.draft || find("artist", artist))
        ) {
            panel = panelFor("artist", artist);
        }
        if (panel) {
            panel.images.push(image);
        } else {
            images.push(image);
        }
    }

    for (const edge of submission.songStaffs) {
        const record = byChange.get(edge.id);

        if (!record) {
            continue;
        }

        const artist = find("artist", {
            published:
                edge.artist ?? edge.artistChange?.artist ?? (edge.artistSubmission ? null : edge.songStaff?.artist),
            draft: edge.artistSubmission,
            changeId: edge.artistChange?.id,
        });

        attach(record, "artistId", artist);

        const member = find("artist", {
            published:
                edge.member ?? edge.memberChange?.artist ?? (edge.memberSubmission ? null : edge.songStaff?.member),
            draft: edge.memberSubmission,
            changeId: edge.memberChange?.id,
        });

        attach(record, "memberId", member);
    }

    for (const edge of submission.animeStudios) {
        const record = byChange.get(edge.id);

        if (record) {
            attach(
                record,
                "studioId",
                find("studio", {
                    published:
                        edge.studio ??
                        edge.studioChange?.studio ??
                        (edge.studioSubmission ? null : edge.animeStudio?.studio),
                    draft: edge.studioSubmission,
                    changeId: edge.studioChange?.id,
                }),
            );
        }
    }

    const comparedThemes = new Set<number>();
    for (const edge of submission.themes) {
        if (edge.theme) {
            comparedThemes.add(edge.theme.id);
        }

        const record = byChange.get(edge.id);

        if (record) {
            attach(
                record,
                "songId",
                find("song", {
                    published: edge.song ?? edge.songChange?.song ?? (edge.songSubmission ? null : edge.theme?.song),
                    draft: edge.songSubmission,
                    changeId: edge.songChange?.id,
                }),
            );
        }
    }

    for (const theme of submission.anime?.themes ?? []) {
        if (comparedThemes.has(theme.id)) {
            continue;
        }

        const panel = theme.song && index.get(`song:published:${theme.song.id}`);
        if (!panel) {
            continue;
        }

        attached.add(panel);
        blocks.push({
            placement: ["themes", "Themes"],
            block: { key: `published-theme:${theme.id}`, title: `Theme · ${theme.slug}`, records: [], panels: [panel] },
        });
    }

    for (const panel of panels) {
        if (attached.has(panel)) continue;

        let placement: Placement;

        if (panel.kind === "song") {
            placement = ["songs", "Songs"];
        } else if (panel.kind === "studio") {
            placement = ["studios", "Studios"];
        } else if (submission.type === "ANIME") {
            placement = ["songs", "Artists"];
        } else if (panel.records[0]?.kind === "artist") {
            placement = ["artist", "Artist details"];
        } else {
            placement = ["members", "New artists"];
        }

        blocks.push({ placement, block: { key: panel.key, records: [], panels: [panel] } });
    }

    return { blocks, moved, images };
}
