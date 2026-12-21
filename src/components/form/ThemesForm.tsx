import { type ReactNode, useId, useRef, useState } from "react";
import styled from "styled-components";

import { useApolloClient } from "@apollo/client/react";
import { faFilm } from "@fortawesome/free-solid-svg-icons";

import { Column, Row } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { ArtistSummaryCard } from "@/components/card/ArtistSummaryCard";
import { getSongSummaryTitle, SongSummaryCard } from "@/components/card/SongSummaryCard";
import { SummaryCard } from "@/components/card/SummaryCard";
import { EntryMediaDialog } from "@/components/dialog/EntryMediaDialog";
import type { ContentDeletion } from "@/components/form/animeDeletes";
import {
    resourceFormResource,
    toArtistChoice,
    toResourceFields,
    toSongChoice,
} from "@/components/form/animeEditorData";
import { savePublishedArtist, savePublishedChoice, type UpsertProgress } from "@/components/form/animeUpserts";
import { type ArtistChoice, ArtistForm } from "@/components/form/ArtistForm";
import { EntryForm } from "@/components/form/EntryForm";
import { type GroupChoice, GroupForm } from "@/components/form/GroupForm";
import { type SongChoice, SongForm } from "@/components/form/SongForm";
import { SongStaffForm, type StaffFields } from "@/components/form/SongStaffForm";
import { type ThemeFields, ThemeForm } from "@/components/form/ThemeForm";
import { type ThemeStaffFields, ThemeStaffForm } from "@/components/form/ThemeStaffForm";
import { Icon } from "@/components/icon/Icon";
import { EntityModal } from "@/components/modal/EntityModal";
import { EntityPicker } from "@/components/picker/EntityPicker";
import { createRepeaterId } from "@/components/repeater/EntityRepeater";
import { Repeater } from "@/components/repeater/Repeater";
import { Switcher, SwitcherOption } from "@/components/switcher/Switcher";
import { Text } from "@/components/text/Text";
import { getFragmentData, graphql } from "@/graphql/generated";
import { toThemeSlug } from "@/utils/createSlug";

const searchEditorArtists = graphql(`
    query SearchEditorArtists($search: String!) {
        search(search: $search) {
            artists {
                data {
                    ...ArtistEditorArtist
                }
            }
        }
    }
`);

const artistResourcesQuery = graphql(`
    query ArtistEditorResources($slug: String!) {
        artist(slug: $slug) {
            id
            resourcesV2 {
                ...ResourceFormResource
            }
            imagesV2 {
                id
                link
                facet
            }
            members {
                edges {
                    id
                    alias
                    as
                    notes
                    relevance
                    node {
                        ...ArtistEditorArtist
                    }
                }
            }
        }
    }
`);

const searchEditorSongs = graphql(`
    query SearchEditorSongs($search: String!) {
        search(search: $search) {
            songs {
                data {
                    ...SongSummaryCardSong
                    id
                    title {
                        romaji
                        native
                    }
                    resourcesV2 {
                        ...ResourceFormResource
                    }
                    staff {
                        id
                        relevance
                        alias
                        as
                        memberAlias
                        memberAs
                        role
                        artist {
                            ...ArtistEditorArtist
                        }
                        member {
                            ...ArtistEditorArtist
                        }
                    }
                }
            }
        }
    }
`);

const searchEditorGroups = graphql(`
    query SearchEditorGroups($search: String!) {
        search(search: $search) {
            groups {
                data {
                    id
                    name
                    slug
                }
            }
        }
    }
`);

const ThemeBody = styled(Column)`
    --gap: 16px;
`;

const TabBar = styled.div`
    overflow-x: auto;
    padding: 4px;
    margin: -4px;
`;

const ItemFields = styled(Column)`
    --gap: 16px;
`;

const EntityFields = styled.div`
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
    gap: 16px;
`;

const Section = styled.div`
    padding-top: 8px;
`;

const themeTabs = [
    { key: "general", label: "General" },
    { key: "song", label: "Song" },
    { key: "entries", label: "Entries" },
    { key: "staff", label: "Staff" },
] as const;

type ThemeTab = (typeof themeTabs)[number]["key"];

function ThemeTabs({ panels }: { panels: Record<ThemeTab, ReactNode> }) {
    const id = useId();
    const [activeTab, setActiveTab] = useState<ThemeTab>("general");

    return (
        <ThemeBody>
            <TabBar>
                <Switcher selectedItem={activeTab} onChange={setActiveTab} role="tablist">
                    {themeTabs.map(({ key, label }, index) => (
                        <SwitcherOption
                            key={key}
                            value={key}
                            role="tab"
                            id={`${id}-${key}-tab`}
                            aria-controls={`${id}-${key}-panel`}
                            aria-selected={activeTab === key}
                            tabIndex={activeTab === key ? 0 : -1}
                            onKeyDown={(event) => {
                                let next: number;

                                switch (event.key) {
                                    case "ArrowLeft":
                                        next = (index + themeTabs.length - 1) % themeTabs.length;
                                        break;
                                    case "ArrowRight":
                                        next = (index + 1) % themeTabs.length;
                                        break;
                                    case "Home":
                                        next = 0;
                                        break;
                                    case "End":
                                        next = themeTabs.length - 1;
                                        break;
                                    default:
                                        return;
                                }

                                event.preventDefault();
                                setActiveTab(themeTabs[next].key);
                                event.currentTarget.parentElement
                                    ?.querySelectorAll<HTMLButtonElement>('[role="tab"]')
                                    [next]?.focus();
                            }}
                        >
                            {label}
                        </SwitcherOption>
                    ))}
                </Switcher>
            </TabBar>
            {themeTabs.map(({ key }) => (
                <div key={key} role="tabpanel" id={`${id}-${key}-panel`} hidden={activeTab !== key}>
                    {activeTab === key && panels[key]}
                </div>
            ))}
        </ThemeBody>
    );
}

interface ThemesFormProps {
    value: Array<ThemeFields>;
    onChange: (value: Array<ThemeFields>) => void;
    canManagePublishedEntities: boolean;
    deletedSongIds: Array<number>;
    deletedStaffIds: Array<number>;
    onDelete: (kind: ContentDeletion["kind"], id: number | undefined, upsertKey: string) => void;
}

export function ThemesForm({
    value,
    onChange,
    canManagePublishedEntities,
    deletedSongIds,
    deletedStaffIds,
    onDelete,
}: ThemesFormProps) {
    const client = useApolloClient();
    const artistProgress = useRef<UpsertProgress>(new Map());
    const [songToDelete, setSongToDelete] = useState<SongChoice | null>(null);
    const [mediaEntry, setMediaEntry] = useState<{ id: number; title: string } | null>(null);

    async function searchGroups(term: string) {
        const { data } = await client.query({
            query: searchEditorGroups,
            variables: { search: term },
            fetchPolicy: "no-cache",
        });
        const groups = new Map<number | string, GroupChoice>();
        const query = term.toLowerCase();

        for (const group of data?.search?.groups?.data ?? []) {
            groups.set(group.id, group);
        }

        for (const { group } of value) {
            if (group?.name.toLowerCase().includes(query)) {
                groups.set(group.id ?? group.localId!, group);
            }
        }

        return [...groups.values()];
    }

    async function searchArtists(term: string) {
        const { data } = await client.query({
            query: searchEditorArtists,
            variables: { search: term },
            fetchPolicy: "no-cache",
        });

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

        for (const artist of data?.search?.artists?.data ?? []) {
            if (artist) {
                const choice = toArtistChoice(artist);

                if (!results.has(choice.id)) {
                    results.set(choice.id, choice);
                }
            }
        }

        return [...results.values()];
    }

    async function loadArtistResources(artist: ArtistChoice): Promise<ArtistChoice> {
        if (artist.id === undefined || artist.resources !== undefined) {
            return artist;
        }

        const { data } = await client.query({
            query: artistResourcesQuery,
            variables: { slug: artist.original?.slug ?? artist.slug },
            fetchPolicy: "no-cache",
        });

        if (data?.artist?.id !== artist.id) {
            throw new Error("Artist not found.");
        }

        return {
            ...artist,
            resources: getFragmentData(resourceFormResource, data.artist.resourcesV2).map(toResourceFields),
            currentImages: data.artist.imagesV2.filter((image) => image.facet === "LARGE_COVER"),
            members: [...data.artist.members.edges]
                .sort((a, b) => a.relevance - b.relevance)
                .map((edge) => {
                    const member = toArtistChoice(edge.node);
                    const original = {
                        memberId: member.id,
                        alias: edge.alias ?? null,
                        as: edge.as ?? null,
                        notes: edge.notes ?? null,
                        relevance: edge.relevance,
                    };

                    return { ...original, key: String(edge.id), id: edge.id, member, original };
                }),
        };
    }

    async function searchSongs(term: string) {
        const { data } = await client.query({
            query: searchEditorSongs,
            variables: { search: term },
            fetchPolicy: "no-cache",
        });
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

        for (const song of data?.search?.songs?.data ?? []) {
            if (!song || deletedSongIds.includes(song.id)) {
                continue;
            }
            const choice = toSongChoice(song);
            const staff = choice.staff.filter(
                (credit) => credit.id === undefined || !deletedStaffIds.includes(credit.id),
            );

            results.set(song.id, {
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

    async function editSong(draft: SongChoice, original: SongChoice) {
        const updated =
            canManagePublishedEntities && original.id !== undefined
                ? await savePublishedChoice(
                      client,
                      "saveSong",
                      { ...draft, original: undefined },
                      { ...original, ...original.original },
                  )
                : {
                      ...draft,
                      original:
                          original.id === undefined ? undefined : (original.original ?? { title: original.title }),
                  };
        const key = original.id ?? original.localId;

        onChange(
            value.map((theme) =>
                theme.song && (theme.song.id ?? theme.song.localId) === key ? { ...theme, song: updated } : theme,
            ),
        );
    }

    async function editArtist(draft: ArtistChoice, original: ArtistChoice) {
        const updated =
            canManagePublishedEntities && original.id !== undefined
                ? await savePublishedArtist(client, draft, artistProgress.current, {
                      ...original,
                      ...original.original,
                  })
                : {
                      ...draft,
                      original:
                          original.id === undefined
                              ? undefined
                              : (original.original ?? { name: original.name, slug: original.slug }),
                  };

        const key = original.id ?? original.localId;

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
            <EntityPicker<ArtistChoice>
                label={label}
                required={required}
                value={artist}
                onChange={select}
                search={searchArtists}
                describe={(item) => item.name.main}
                renderCard={(item) => <ArtistSummaryCard artist={item} linkToArtist={item.id !== undefined} />}
                getKey={(item) => item.id ?? item.localId!}
                initialValue={() => ({
                    localId: createRepeaterId(),
                    name: {
                        main: "",
                        native: null,
                    },
                    slug: "",
                    resources: [],
                })}
                isValid={(item) =>
                    Boolean(
                        item.name.main.trim() &&
                            item.slug.trim() &&
                            (item.id !== undefined || item.name.native?.trim()),
                    )
                }
                saveNew={
                    canManagePublishedEntities
                        ? (draft) => savePublishedArtist(client, draft, artistProgress.current)
                        : undefined
                }
                onEdit={canManagePublishedEntities || artist?.id === undefined ? editArtist : undefined}
                loadEditDraft={loadArtistResources}
                editSubmitLabel={canManagePublishedEntities && artist?.id !== undefined ? "Save" : "Update draft"}
                renderFields={(item, update) => (
                    <ArtistForm
                        value={item}
                        setValue={update}
                        canRemovePublishedMembers={canManagePublishedEntities}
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
                    key: createRepeaterId(),
                    type: null,
                    sequence: null,
                    slug: "",
                    group: null,
                    song: null,
                    entries: [],
                })}
                addLabel="Add Theme"
                removeLabel="Delete Theme"
                canRemove={(item) => canManagePublishedEntities || item.id === undefined}
                onRemove={(item) => onDelete("theme", item.id, `theme:${item.key}`)}
                alignItems="flex-start"
                renderItem={(item, update) => (
                    <ThemeTabs
                        panels={{
                            general: (
                                <ThemeBody>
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
                                        search={searchGroups}
                                        describe={(group) => group.name}
                                        renderCard={(group) => (
                                            <SummaryCard title={group.name} description={group.slug} />
                                        )}
                                        getKey={(group) => group.id ?? group.localId!}
                                        initialValue={() => ({ localId: createRepeaterId(), name: "", slug: "" })}
                                        isValid={(group) => Boolean(group.name.trim() && group.slug.trim())}
                                        saveNew={
                                            canManagePublishedEntities
                                                ? (draft) => savePublishedChoice(client, "saveThemeGroup", draft)
                                                : undefined
                                        }
                                        renderFields={(group, setGroup) => (
                                            <GroupForm value={group} setValue={setGroup} />
                                        )}
                                    />
                                </ThemeBody>
                            ),
                            song: (
                                <ThemeBody>
                                    <EntityPicker<SongChoice>
                                        label="Song"
                                        value={item.song}
                                        onChange={(song) => update({ song })}
                                        canClear={item.song?.id !== undefined}
                                        onDelete={
                                            canManagePublishedEntities || item.song?.id === undefined
                                                ? setSongToDelete
                                                : undefined
                                        }
                                        search={searchSongs}
                                        describe={getSongSummaryTitle}
                                        renderCard={(song) => <SongSummaryCard song={song} />}
                                        getKey={(song) => song.id ?? song.localId!}
                                        initialValue={() => ({
                                            localId: createRepeaterId(),
                                            title: { romaji: "", native: "" },
                                            resources: [],
                                            staff: [],
                                        })}
                                        isValid={(song) =>
                                            song.id !== undefined ||
                                            Boolean(song.title.romaji?.trim() && song.title.native?.trim())
                                        }
                                        saveNew={
                                            canManagePublishedEntities
                                                ? (draft) => savePublishedChoice(client, "saveSong", draft)
                                                : undefined
                                        }
                                        onEdit={editSong}
                                        editSubmitLabel={
                                            canManagePublishedEntities && item.song?.id !== undefined
                                                ? "Save"
                                                : "Update draft"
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
                                                canRemovePublishedResources={canManagePublishedEntities}
                                            />
                                        )}
                                    />
                                    {item.song && (
                                        <Section>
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
                                                    key: createRepeaterId(),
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
                                                    key: createRepeaterId(),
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
                                                canRemove={(staff) =>
                                                    canManagePublishedEntities || staff.id === undefined
                                                }
                                                onRemove={(staff) =>
                                                    onDelete("songStaff", staff.id, `staff:${staff.key}`)
                                                }
                                                removeLabel="Delete Staff"
                                                alignItems="flex-start"
                                                renderItem={(staff, setStaff) => (
                                                    <ItemFields>
                                                        <EntityFields>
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
                                                        </EntityFields>
                                                        <SongStaffForm
                                                            value={staff}
                                                            withMemberFields={!!staff.member}
                                                            setValue={(changes) =>
                                                                setStaff({ ...changes, dirty: true })
                                                            }
                                                        />
                                                    </ItemFields>
                                                )}
                                            />
                                        </Section>
                                    )}
                                </ThemeBody>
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
                                        key: createRepeaterId(),
                                        artist: null,
                                        role: "",
                                        alias: null,
                                    })}
                                    addLabel="Add Staff"
                                    removeLabel="Delete Staff"
                                    reorderable
                                    canRemove={(staff) => canManagePublishedEntities || staff.id === undefined}
                                    onRemove={(staff) => onDelete("themeStaff", staff.id, `theme-staff:${staff.key}`)}
                                    alignItems="flex-start"
                                    renderItem={(staff, setStaff) => (
                                        <ItemFields>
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
                                        </ItemFields>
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
                                        key: createRepeaterId(),
                                        version: item.entries.length + 1,
                                        episodes: null,
                                        notes: "",
                                        spoiler: false,
                                        nsfw: false,
                                        resources: [],
                                    })}
                                    addLabel="Add Entry"
                                    removeLabel="Delete Entry"
                                    canRemove={(entry) => canManagePublishedEntities || entry.id === undefined}
                                    onRemove={(entry) => onDelete("entry", entry.id, `entry:${entry.key}`)}
                                    alignItems="flex-start"
                                    itemActions={(entry) => {
                                        const entryId = entry.id;

                                        if (!canManagePublishedEntities || entryId === undefined) {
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
                                            canRemovePublishedResources={canManagePublishedEntities}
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
                <EntityModal title="Delete Song" width={440} onClose={() => setSongToDelete(null)}>
                    <Column style={{ "--gap": "20px" }}>
                        <Text as="p">
                            {songToDelete.id === undefined
                                ? `Remove “${getSongSummaryTitle(songToDelete)}” from this draft?`
                                : `Delete “${getSongSummaryTitle(songToDelete)}” from the database when you save?`}
                        </Text>
                        <Row style={{ "--gap": "8px", "--justify-content": "flex-end" }}>
                            <Button type="button" onClick={() => setSongToDelete(null)}>
                                Cancel
                            </Button>
                            <Button
                                type="button"
                                variant="warning"
                                onClick={() => {
                                    deleteSong(songToDelete);
                                    setSongToDelete(null);
                                }}
                            >
                                {songToDelete.id === undefined ? "Remove Song" : "Delete on Save"}
                            </Button>
                        </Row>
                    </Column>
                </EntityModal>
            )}
        </>
    );
}
