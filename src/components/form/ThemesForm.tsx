import { type ReactNode, useId, useRef, useState } from "react";
import styled from "styled-components";

import { useApolloClient } from "@apollo/client/react";

import { Column, Row } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { ArtistSummaryCard } from "@/components/card/ArtistSummaryCard";
import { getSongSummaryTitle, SongSummaryCard } from "@/components/card/SongSummaryCard";
import { SummaryCard } from "@/components/card/SummaryCard";
import type { ContentDeletion } from "@/components/form/animeDeletes";
import {
    resourceFormResource,
    toArtistChoice,
    toResourceFields,
    toSongChoice,
} from "@/components/form/animeEditorData";
import { savePublishedArtist, savePublishedChoice, type UpsertProgress } from "@/components/form/animeUpserts";
import { ArtistForm } from "@/components/form/ArtistForm";
import { Datalist } from "@/components/form/Datalist";
import { GroupForm } from "@/components/form/GroupForm";
import { Input } from "@/components/form/Input";
import { NumberInput } from "@/components/form/NumberInput";
import Switch from "@/components/form/Switch";
import { TextArea } from "@/components/form/TextArea";
import {
    type ArtistChoice,
    type GroupChoice,
    type SongChoice,
    type StaffFields,
    type ThemeFields,
    themeSlug,
} from "@/components/form/themeFields";
import { Listbox, ListboxOption } from "@/components/listbox/Listbox";
import { EntityModal } from "@/components/modal/EntityModal";
import { EntityPicker } from "@/components/picker/EntityPicker";
import { createRepeaterId } from "@/components/repeater/EntityRepeater";
import { Repeater } from "@/components/repeater/Repeater";
import { Switcher, SwitcherOption } from "@/components/switcher/Switcher";
import { Text } from "@/components/text/Text";
import { getFragmentData, graphql } from "@/graphql/generated";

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
                    staff {
                        id
                        relevance
                        alias
                        as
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

const FormFields = styled.div`
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 140px), 1fr));
    gap: 12px;
    align-items: end;
`;

const FormField = styled.div`
    display: grid;
    gap: 6px;
    min-width: 0;
`;

const songStaffRoles = [
    "A&R",
    "Arrangement",
    "Assistance",
    "Choreography",
    "Composition",
    "Featuring",
    "Lyrics",
    "Mixing",
    "Performance",
    "Piano",
    "Producer",
    "Production",
    "Production Assistance",
    "Production Manager",
    "Recording",
    "Strings Arrangement",
];

const themeTabs = [
    { key: "general", label: "General" },
    { key: "song", label: "Song" },
    { key: "entries", label: "Entries" },
] as const;

type ThemeTab = (typeof themeTabs)[number]["key"];

function ThemeTabs({ label, panels }: { label: string; panels: Record<ThemeTab, ReactNode> }) {
    const id = useId();
    const [activeTab, setActiveTab] = useState<ThemeTab>("general");

    return (
        <ThemeBody>
            <TabBar>
                <Switcher selectedItem={activeTab} onChange={setActiveTab} role="tablist" aria-label={label}>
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
                <div
                    key={key}
                    role="tabpanel"
                    id={`${id}-${key}-panel`}
                    aria-labelledby={`${id}-${key}-tab`}
                    hidden={activeTab !== key}
                >
                    {panels[key]}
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
            value.map((theme) =>
                theme.song
                    ? {
                          ...theme,
                          song: {
                              ...theme.song,
                              staff: theme.song.staff.map((staff) => ({
                                  ...staff,
                                  artist: replace(staff.artist),
                                  member: replace(staff.member),
                              })),
                          },
                      }
                    : theme,
            ),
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
    ) {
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
                onEdit={editArtist}
                loadEditDraft={loadArtistResources}
                editSubmitLabel={canManagePublishedEntities && artist?.id !== undefined ? "Save" : "Update draft"}
                renderFields={(item, update) => <ArtistForm value={item} setValue={update} />}
            />
        );
    }

    return (
        <>
            <Repeater<ThemeFields>
                header={<Text>Themes</Text>}
                itemTitle={(item) => themeSlug(item)}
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
                        label={themeSlug(item)}
                        panels={{
                            general: (
                                <ThemeBody>
                                    <FormFields>
                                        <FormField>
                                            <Text>Type</Text>
                                            <Listbox
                                                aria-label="Theme Type"
                                                required
                                                nullable
                                                resettable
                                                defaultValue={null}
                                                value={item.type}
                                                onValueChange={(type) => update({ type: type as ThemeFields["type"] })}
                                            >
                                                <ListboxOption value={null} hidden>Select</ListboxOption>
                                                <ListboxOption value="OP">Opening</ListboxOption>
                                                <ListboxOption value="ED">Ending</ListboxOption>
                                                <ListboxOption value="IN">Insert Song</ListboxOption>
                                            </Listbox>
                                        </FormField>
                                        <FormField>
                                            <Text>Sequence</Text>
                                            <NumberInput
                                                value={item.sequence}
                                                onChange={(sequence) => update({ sequence })}
                                                inputProps={{ "aria-label": "Sequence", step: "any" }}
                                            />
                                        </FormField>
                                        <FormField>
                                            <Text>Slug</Text>
                                            <Input
                                                value={item.slug ?? ""}
                                                onChange={(slug) => update({ slug })}
                                                inputProps={{
                                                    "aria-label": "Theme Slug",
                                                    required: true,
                                                    pattern: ".*\\S.*",
                                                    placeholder: themeSlug({ ...item, slug: "" }),
                                                }}
                                            />
                                        </FormField>
                                    </FormFields>
                                    <EntityPicker<GroupChoice>
                                        label="Group"
                                        value={item.group}
                                        onChange={(group) => update({ group })}
                                        searchPlaceholder="Search groups by name"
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
                                            <>
                                                <SongSummaryCard song={song} />
                                                <FormField>
                                                    <Text>Romaji Title</Text>
                                                    <Input
                                                        value={song.title.romaji ?? ""}
                                                        onChange={(romaji) =>
                                                            setSong({ ...song, title: { ...song.title, romaji } })
                                                        }
                                                        inputProps={{ "aria-label": "Romaji Title" }}
                                                    />
                                                </FormField>
                                                <FormField>
                                                    <Text>Native Title</Text>
                                                    <Input
                                                        value={song.title.native ?? ""}
                                                        onChange={(native) =>
                                                            setSong({ ...song, title: { ...song.title, native } })
                                                        }
                                                        inputProps={{ "aria-label": "Native Title" }}
                                                    />
                                                </FormField>
                                            </>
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
                                                    role: "",
                                                })}
                                                duplicateItem={({ artist, member, alias, as, role }) => ({
                                                    key: createRepeaterId(),
                                                    artist,
                                                    member,
                                                    alias,
                                                    as,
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
                                                                setStaff({ member, dirty: true }),
                                                            )}
                                                        </EntityFields>
                                                        <FormFields>
                                                            <FormField>
                                                                <Text>Role</Text>
                                                                <Datalist
                                                                    value={staff.role}
                                                                    onChange={(role) => setStaff({ role, dirty: true })}
                                                                    options={songStaffRoles}
                                                                />
                                                            </FormField>
                                                            <FormField>
                                                                <Text>Alias</Text>
                                                                <Input
                                                                    value={staff.alias ?? ""}
                                                                    onChange={(alias) =>
                                                                        setStaff({ alias, dirty: true })
                                                                    }
                                                                    inputProps={{ "aria-label": "Alias" }}
                                                                />
                                                            </FormField>
                                                            <FormField>
                                                                <Text>As</Text>
                                                                <Input
                                                                    value={staff.as ?? ""}
                                                                    onChange={(as) => setStaff({ as, dirty: true })}
                                                                    inputProps={{ "aria-label": "As" }}
                                                                />
                                                            </FormField>
                                                        </FormFields>
                                                    </ItemFields>
                                                )}
                                            />
                                        </Section>
                                    )}
                                </ThemeBody>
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
                                    })}
                                    addLabel="Add Entry"
                                    removeLabel="Delete Entry"
                                    canRemove={(entry) => canManagePublishedEntities || entry.id === undefined}
                                    onRemove={(entry) => onDelete("entry", entry.id, `entry:${entry.key}`)}
                                    alignItems="flex-start"
                                    renderItem={(entry, setEntry) => (
                                        <ItemFields>
                                            <FormFields>
                                                <FormField>
                                                    <Text>Version</Text>
                                                    <NumberInput
                                                        value={entry.version}
                                                        onChange={(version) => setEntry({ version })}
                                                        inputProps={{
                                                            "aria-label": "Entry version",
                                                            step: "any",
                                                            required: true,
                                                        }}
                                                    />
                                                </FormField>
                                                <FormField>
                                                    <FormField>
                                                        <Text>Episodes</Text>
                                                        <Input
                                                            value={entry.episodes ?? ""}
                                                            onChange={(episodes) => setEntry({ episodes })}
                                                            inputProps={{ "aria-label": "Episodes" }}
                                                        />
                                                    </FormField>
                                                </FormField>
                                                <FormField>
                                                    <Text style={{ gap: "32px" }}>Spoiler</Text>
                                                    <Switch
                                                        id={`entry-${entry.key}-spoiler`}
                                                        isChecked={entry.spoiler}
                                                        onCheckedChange={(spoiler) => setEntry({ spoiler })}
                                                    />
                                                </FormField>
                                                <FormField>
                                                    <Text style={{ gap: "16px" }}>NSFW</Text>
                                                    <Switch
                                                        id={`entry-${entry.key}-nsfw`}
                                                        isChecked={entry.nsfw}
                                                        onCheckedChange={(nsfw) => setEntry({ nsfw })}
                                                    />
                                                </FormField>
                                            </FormFields>
                                            <FormField>
                                                <Text>Notes</Text>
                                                <TextArea
                                                    aria-label="Entry notes"
                                                    value={entry.notes}
                                                    onChange={(event) => setEntry({ notes: event.target.value })}
                                                />
                                            </FormField>
                                        </ItemFields>
                                    )}
                                />
                            ),
                        }}
                    />
                )}
            />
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
