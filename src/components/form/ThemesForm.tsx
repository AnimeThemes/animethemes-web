import { type ReactNode, useRef, useState } from "react";

import { faFilm } from "@fortawesome/free-solid-svg-icons";

import { Column } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { getSongSummaryTitle, SongSummaryCard } from "@/components/card/SongSummaryCard";
import { SummaryCard } from "@/components/card/SummaryCard";
import { ConfirmDialog } from "@/components/dialog/ConfirmDialog";
import { EntryMediaDialog } from "@/components/dialog/EntryMediaDialog";
import { type ArtistChoice, ArtistForm, toArtistChoice, toArtistDetails } from "@/components/form/ArtistForm";
import { EntryForm } from "@/components/form/EntryForm";
import { FormFields } from "@/components/form/FormFields";
import { type GroupChoice, GroupForm } from "@/components/form/GroupForm";
import { type SongChoice, SongForm, toSongChoice } from "@/components/form/SongForm";
import { SongStaffForm, type StaffFields } from "@/components/form/SongStaffForm";
import { type ThemeFields, ThemeForm } from "@/components/form/ThemeForm";
import { type ThemeStaffFields, ThemeStaffForm } from "@/components/form/ThemeStaffForm";
import { Icon } from "@/components/icon/Icon";
import { ArtistPicker } from "@/components/picker/ArtistPicker";
import { EntityPicker } from "@/components/picker/EntityPicker";
import { Repeater } from "@/components/repeater/Repeater";
import { TabPanels } from "@/components/switcher/TabPanels";
import { Text } from "@/components/text/Text";
import { Toast } from "@/components/toast/Toast";
import { useToasts } from "@/context/toastContext";
import { client } from "@/graphql/client";
import { graphql } from "@/graphql/generated";
import type { DeletableKind } from "@/lib/client/content";
import { savePublishedArtist, saveSong, saveThemeGroup, type UpsertProgress } from "@/lib/client/editorUpserts";
import { searchArtists, searchGroups, searchSongs } from "@/lib/client/search";
import createLocalId from "@/utils/createLocalId";
import { toThemeSlug } from "@/utils/createSlug";

const THEMES_FORM_ARTIST_QUERY = graphql(`
    query ThemesFormArtist($slug: String!) {
        artist(slug: $slug) {
            id
            ...ArtistFormArtistDetails
        }
    }
`);

const THEME_TABS = [
    { key: "general", label: "General" },
    { key: "song", label: "Song" },
    { key: "entries", label: "Entries" },
    { key: "staff", label: "Staff" },
] as const;

interface ThemesFormProps {
    value: Array<ThemeFields>;
    onChange: (value: Array<ThemeFields>) => void;
    isModerator: boolean;
    deletedSongIds: Array<number>;
    deletedStaffIds: Array<number>;
    onDelete: (kind: DeletableKind, id: number | undefined, stepKey: string) => void;
}

export function ThemesForm({
    value,
    onChange,
    isModerator,
    deletedSongIds,
    deletedStaffIds,
    onDelete,
}: ThemesFormProps) {
    const { dispatchToast } = useToasts();
    const artistProgress = useRef<UpsertProgress>(new Map());
    const completedArtistDeletes = useRef(new Set<string>());
    const [songToDelete, setSongToDelete] = useState<SongChoice | null>(null);
    const [mediaEntry, setMediaEntry] = useState<{ id: number; title: string } | null>(null);

    async function findGroups(term: string) {
        const groups = new Map<number | string, GroupChoice>();
        const query = term.toLowerCase();

        for (const group of await searchGroups(term)) {
            groups.set(group.id, group);
        }

        for (const { group } of value) {
            if (group?.name.toLowerCase().includes(query)) {
                groups.set(group.id ?? group.localId!, group);
            }
        }

        return [...groups.values()];
    }

    async function findArtists(term: string) {
        const results = new Map<number | string, ArtistChoice>();

        for (const theme of value) {
            for (const { artist, member } of theme.song?.staff ?? []) {
                for (const choice of [artist, member]) {
                    if (choice?.name.main.toLowerCase().includes(term.toLowerCase())) {
                        results.set(choice.id ?? choice.localId!, choice);
                    }
                }
            }
        }

        for (const artist of await searchArtists(term)) {
            const choice = toArtistChoice(artist);

            if (!results.has(choice.id)) {
                results.set(choice.id, choice);
            }
        }

        return [...results.values()];
    }

    async function loadArtistDetails(artist: ArtistChoice): Promise<ArtistChoice> {
        if (artist.id === undefined || artist.resources !== undefined) {
            return artist;
        }

        const { data } = await client.query({
            query: THEMES_FORM_ARTIST_QUERY,
            variables: { slug: artist.original?.slug ?? artist.slug },
            fetchPolicy: "no-cache",
        });

        if (data?.artist?.id !== artist.id) {
            throw new Error("Artist not found.");
        }

        return { ...artist, ...toArtistDetails(data.artist) };
    }

    async function findSongs(term: string) {
        const results = new Map<number | string, SongChoice>();
        const currentArtists = new Map<number, ArtistChoice>();

        for (const theme of value) {
            for (const { artist, member } of theme.song?.staff ?? []) {
                for (const choice of [artist, member]) {
                    if (choice?.id !== undefined) {
                        currentArtists.set(choice.id, choice);
                    }
                }
            }
        }

        const currentArtist = (artist: ArtistChoice | null) =>
            artist?.id === undefined ? artist : (currentArtists.get(artist.id) ?? artist);

        for (const song of await searchSongs(term)) {
            const choice = toSongChoice(song);

            if (deletedSongIds.includes(choice.id)) {
                continue;
            }

            const staff = choice.staff.filter(
                (credit) => credit.id === undefined || !deletedStaffIds.includes(credit.id),
            );

            results.set(choice.id, {
                ...choice,
                staffOrderChanged: staff.length !== choice.staff.length,
                staff: staff.map((staff) => ({
                    ...staff,
                    artist: currentArtist(staff.artist),
                    member: currentArtist(staff.member),
                })),
            });
        }

        const query = term.toLowerCase();

        for (const { song } of value) {
            if (!song || (song.id !== undefined && deletedSongIds.includes(song.id))) {
                continue;
            }

            const key = song.id ?? song.localId!;

            if (
                results.has(key) ||
                [song.title.romaji, song.title.native].some((title) => title?.toLowerCase().includes(query))
            ) {
                results.set(key, song);
            }
        }
        return [...results.values()];
    }

    function updateSongStaff(song: SongChoice, staff: Array<StaffFields>, reordered = false) {
        const key = song.id ?? song.localId;
        const updated = { ...song, staff, staffOrderChanged: reordered || song.staffOrderChanged };

        onChange(
            value.map((theme) =>
                theme.song && (theme.song.id ?? theme.song.localId) === key ? { ...theme, song: updated } : theme,
            ),
        );
    }

    function notifySaved(key: string, name: string) {
        dispatchToast(key, <Toast>{name} saved.</Toast>);
    }

    async function saveNewSong(draft: SongChoice) {
        const song = await saveSong(draft);

        notifySaved(`song-${song.id}`, getSongSummaryTitle(song));

        return song;
    }

    async function saveNewGroup(draft: GroupChoice) {
        const group = await saveThemeGroup(draft);

        notifySaved(`group-${group.id}`, group.name);

        return group;
    }

    async function editSong(draft: SongChoice, original: SongChoice) {
        const updated =
            isModerator && original.id !== undefined
                ? await saveSong({ ...draft, original: undefined }, { ...original, ...original.original })
                : {
                      ...draft,
                      original:
                          original.id === undefined ? undefined : (original.original ?? { title: original.title }),
                  };
        const key = original.id ?? original.localId;

        if (isModerator && original.id !== undefined) {
            notifySaved(`song-${original.id}`, getSongSummaryTitle(updated));
        }

        onChange(
            value.map((theme) =>
                theme.song && (theme.song.id ?? theme.song.localId) === key ? { ...theme, song: updated } : theme,
            ),
        );
    }

    async function editArtist(draft: ArtistChoice, original: ArtistChoice) {
        const updated =
            isModerator && original.id !== undefined
                ? await savePublishedArtist(
                      draft,
                      artistProgress.current,
                      { ...original, ...original.original },
                      completedArtistDeletes.current,
                  )
                : {
                      ...draft,
                      original:
                          original.id === undefined
                              ? undefined
                              : (original.original ?? { name: original.name, slug: original.slug }),
                  };

        const key = original.id ?? original.localId;

        if (isModerator && original.id !== undefined) {
            notifySaved(`artist-${original.id}`, updated.name.main);
        }

        const replace = (artist: ArtistChoice | null) =>
            artist && (artist.id ?? artist.localId) === key ? updated : artist;

        onChange(
            value.map((theme) => ({
                ...theme,
                staff: theme.staff?.map((staff) => ({ ...staff, artist: replace(staff.artist) })),
                song: theme.song && {
                    ...theme.song,
                    staff: theme.song.staff.map((staff) => ({
                        ...staff,
                        artist: replace(staff.artist),
                        member: replace(staff.member),
                    })),
                },
            })),
        );
    }

    function deleteSong(song: SongChoice) {
        onDelete("song", song.id, `song:${song.localId}`);
        const key = song.id ?? song.localId;
        onChange(
            value.map((theme) =>
                theme.song && (theme.song.id ?? theme.song.localId) === key ? { ...theme, song: null } : theme,
            ),
        );
    }

    function artistPicker(
        label: string,
        artist: ArtistChoice | null,
        select: (artist: ArtistChoice | null) => void,
        required = false,
        withMembers = true,
    ): ReactNode {
        return (
            <ArtistPicker
                label={label}
                required={required}
                value={artist}
                onChange={select}
                search={findArtists}
                isModerator={isModerator}
                onEdit={isModerator || artist?.id === undefined ? editArtist : undefined}
                loadEditDraft={loadArtistDetails}
                renderFields={(item, update) => (
                    <ArtistForm
                        value={item}
                        setValue={update}
                        canRemovePublishedMembers={isModerator}
                        canDeletePublishedImages={isModerator}
                        renderMemberPicker={
                            withMembers
                                ? (member, selectMember) => artistPicker("Member", member, selectMember, true, false)
                                : undefined
                        }
                    />
                )}
            />
        );
    }

    return (
        <>
            <Repeater<ThemeFields>
                header={<Text>Themes</Text>}
                itemTitle={(item) => toThemeSlug(item) || "New theme"}
                initiallyCollapsed={(item) => item.id !== undefined}
                transparentItems
                value={value}
                onChange={onChange}
                getKey={(item) => item.key}
                createItem={() => ({
                    key: createLocalId(),
                    type: null,
                    sequence: null,
                    slug: "",
                    group: null,
                    song: null,
                    entries: [],
                })}
                addLabel="Add Theme"
                removeLabel="Delete Theme"
                canRemove={(item) => isModerator || item.id === undefined}
                onRemove={(item) => onDelete("theme", item.id, `theme:${item.key}`)}
                alignItems="flex-start"
                renderItem={(item, update) => (
                    <TabPanels
                        tabs={THEME_TABS}
                        panels={{
                            general: (
                                <Column style={{ "--gap": "16px" }}>
                                    <ThemeForm
                                        value={item}
                                        setValue={(changes) =>
                                            update({
                                                ...changes,
                                                slug: changes.slug ?? toThemeSlug({ ...item, ...changes, slug: null }),
                                            })
                                        }
                                    />
                                    <EntityPicker<GroupChoice>
                                        label="Group"
                                        value={item.group}
                                        onChange={(group) =>
                                            update({
                                                group,
                                                slug:
                                                    item.group?.slug === group?.slug
                                                        ? item.slug
                                                        : toThemeSlug({ ...item, group, slug: null }),
                                            })
                                        }
                                        searchPlaceholder="Search..."
                                        search={findGroups}
                                        describe={(group) => group.name}
                                        renderCard={(group) => (
                                            <SummaryCard title={group.name} description={group.slug} />
                                        )}
                                        getKey={(group) => group.id ?? group.localId!}
                                        initialValue={() => ({ localId: createLocalId(), name: "", slug: "" })}
                                        isValid={(group) => Boolean(group.name.trim() && group.slug.trim())}
                                        saveNew={isModerator ? saveNewGroup : undefined}
                                        renderFields={(group, setGroup) => (
                                            <GroupForm value={group} setValue={setGroup} />
                                        )}
                                    />
                                </Column>
                            ),
                            song: (
                                <Column style={{ "--gap": "16px" }}>
                                    <EntityPicker<SongChoice>
                                        label="Song"
                                        value={item.song}
                                        onChange={(song) => update({ song })}
                                        canClear={item.song?.id !== undefined}
                                        onDelete={
                                            isModerator || item.song?.id === undefined ? setSongToDelete : undefined
                                        }
                                        search={findSongs}
                                        describe={getSongSummaryTitle}
                                        renderCard={(song) => <SongSummaryCard song={song} />}
                                        getKey={(song) => song.id ?? song.localId!}
                                        initialValue={() => ({
                                            localId: createLocalId(),
                                            title: { romaji: "", native: "" },
                                            resources: [],
                                            staff: [],
                                        })}
                                        isValid={(song) =>
                                            song.id !== undefined ||
                                            Boolean(song.title.romaji?.trim() && song.title.native?.trim())
                                        }
                                        saveNew={isModerator ? saveNewSong : undefined}
                                        onEdit={editSong}
                                        editSubmitLabel={
                                            isModerator && item.song?.id !== undefined ? "Save" : "Update draft"
                                        }
                                        renderFields={(song, setSong) => (
                                            <SongForm
                                                title={song.title}
                                                onChange={(title) => setSong({ ...song, title })}
                                                resources={song.resources ?? []}
                                                onResourcesChange={(resources, removed) =>
                                                    setSong({
                                                        ...song,
                                                        resources,
                                                        removedResourceIds: [
                                                            ...(song.removedResourceIds ?? []),
                                                            ...removed,
                                                        ],
                                                    })
                                                }
                                                canRemovePublishedResources={isModerator}
                                            />
                                        )}
                                    />
                                    {item.song && (
                                        <Repeater<StaffFields>
                                            header={<Text>Staff</Text>}
                                            transparentItems
                                            itemTitle={(staff, index) =>
                                                staff.artist?.name.main || `Credit ${index + 1}`
                                            }
                                            value={item.song.staff}
                                            onChange={(staff) =>
                                                updateSongStaff(
                                                    item.song!,
                                                    staff,
                                                    staff.length < item.song!.staff.length,
                                                )
                                            }
                                            onReorder={(staff) => updateSongStaff(item.song!, staff, true)}
                                            getKey={(staff) => staff.key}
                                            createItem={() => ({
                                                key: createLocalId(),
                                                artist: null,
                                                member: null,
                                                alias: "",
                                                as: "",
                                                memberAlias: null,
                                                memberAs: null,
                                                role: "",
                                            })}
                                            duplicateItem={({
                                                artist,
                                                member,
                                                alias,
                                                as,
                                                memberAlias,
                                                memberAs,
                                                role,
                                            }) => ({
                                                key: createLocalId(),
                                                artist,
                                                member,
                                                alias,
                                                as,
                                                memberAlias,
                                                memberAs,
                                                role,
                                            })}
                                            duplicateLabel="Duplicate Staff"
                                            addLabel="Add Staff"
                                            reorderable
                                            canRemove={(staff) => isModerator || staff.id === undefined}
                                            onRemove={(staff) => onDelete("songStaff", staff.id, `staff:${staff.key}`)}
                                            removeLabel="Delete Staff"
                                            alignItems="flex-start"
                                            renderItem={(staff, setStaff) => (
                                                <Column style={{ "--gap": "16px" }}>
                                                    <FormFields>
                                                        {artistPicker(
                                                            "Artist",
                                                            staff.artist,
                                                            (artist) => setStaff({ artist, dirty: true }),
                                                            true,
                                                        )}
                                                        {artistPicker("Member", staff.member, (member) =>
                                                            setStaff({
                                                                member,
                                                                ...(member === null
                                                                    ? { memberAlias: null, memberAs: null }
                                                                    : {}),
                                                                dirty: true,
                                                            }),
                                                        )}
                                                    </FormFields>
                                                    <SongStaffForm
                                                        value={staff}
                                                        withMemberFields={!!staff.member}
                                                        setValue={(changes) => setStaff({ ...changes, dirty: true })}
                                                    />
                                                </Column>
                                            )}
                                        />
                                    )}
                                </Column>
                            ),
                            staff: (
                                <Repeater<ThemeStaffFields>
                                    header={<Text>Staff</Text>}
                                    transparentItems
                                    itemTitle={(staff, index) => staff.artist?.name.main || `Credit ${index + 1}`}
                                    value={item.staff ?? []}
                                    onChange={(staff) => update({ staff })}
                                    getKey={(staff) => staff.key}
                                    createItem={() => ({
                                        key: createLocalId(),
                                        artist: null,
                                        role: "",
                                        alias: null,
                                    })}
                                    addLabel="Add Staff"
                                    removeLabel="Delete Staff"
                                    reorderable
                                    canRemove={(staff) => isModerator || staff.id === undefined}
                                    onRemove={(staff) => onDelete("themeStaff", staff.id, `theme-staff:${staff.key}`)}
                                    alignItems="flex-start"
                                    renderItem={(staff, setStaff) => (
                                        <Column style={{ "--gap": "16px" }}>
                                            {artistPicker(
                                                "Artist",
                                                staff.artist,
                                                (artist) => setStaff({ artist, dirty: true }),
                                                true,
                                            )}
                                            <ThemeStaffForm
                                                value={staff}
                                                setValue={(changes) => setStaff({ ...changes, dirty: true })}
                                            />
                                        </Column>
                                    )}
                                />
                            ),
                            entries: (
                                <Repeater
                                    header={<Text>Entries</Text>}
                                    transparentItems
                                    itemTitle={(entry) =>
                                        entry.version === null ? "Entry" : `Version ${entry.version}`
                                    }
                                    value={item.entries}
                                    onChange={(entries) => update({ entries })}
                                    getKey={(entry) => entry.key}
                                    createItem={() => ({
                                        key: createLocalId(),
                                        version: item.entries.length + 1,
                                        episodes: null,
                                        notes: "",
                                        spoiler: false,
                                        nsfw: false,
                                        resources: [],
                                    })}
                                    addLabel="Add Entry"
                                    removeLabel="Delete Entry"
                                    canRemove={(entry) => isModerator || entry.id === undefined}
                                    onRemove={(entry) => onDelete("entry", entry.id, `entry:${entry.key}`)}
                                    alignItems="flex-start"
                                    itemActions={(entry) => {
                                        const entryId = entry.id;

                                        if (!isModerator || entryId === undefined) {
                                            return null;
                                        }

                                        return (
                                            <Button
                                                type="button"
                                                variant="silent"
                                                isCircle
                                                title="Videos"
                                                onClick={() =>
                                                    setMediaEntry({
                                                        id: entryId,
                                                        title: `${item.slug} v${entry.version ?? 1} videos`,
                                                    })
                                                }
                                            >
                                                <Icon icon={faFilm} />
                                            </Button>
                                        );
                                    }}
                                    renderItem={(entry, setEntry) => (
                                        <EntryForm
                                            value={entry}
                                            setValue={setEntry}
                                            canRemovePublishedResources={isModerator}
                                        />
                                    )}
                                />
                            ),
                        }}
                    />
                )}
            />
            {mediaEntry && (
                <EntryMediaDialog
                    entryId={mediaEntry.id}
                    title={mediaEntry.title}
                    onClose={() => setMediaEntry(null)}
                />
            )}
            {songToDelete && (
                <ConfirmDialog
                    title="Delete Song"
                    confirmLabel={songToDelete.id === undefined ? "Remove Song" : "Delete on Save"}
                    onConfirm={() => {
                        deleteSong(songToDelete);
                        setSongToDelete(null);
                    }}
                    onClose={() => setSongToDelete(null)}
                >
                    {songToDelete.id === undefined
                        ? `Remove “${getSongSummaryTitle(songToDelete)}” from this draft?`
                        : `Delete “${getSongSummaryTitle(songToDelete)}” from the database when you save?`}
                </ConfirmDialog>
            )}
        </>
    );
}
