import { memo, startTransition, useCallback, useContext, useMemo, useState } from "react";
import styled from "styled-components";
import type { GetServerSideProps } from "next";
import { useRouter } from "next/router";

import { CombinedGraphQLErrors } from "@apollo/client";
import { NetworkStatus } from "@apollo/client";
import { useMutation, useQuery } from "@apollo/client/react";
import {
    faArrowTurnDown,
    faArrowTurnUp,
    faCheck,
    faEllipsisVertical,
    faGripVertical,
    faPen,
    faPlus,
    faShuffle,
    faTrash,
    faTrophy,
    faXmark,
} from "@fortawesome/free-solid-svg-icons";
import type { ResultOf } from "@graphql-typed-document-node/core";
import { shuffle } from "lodash-es";
import { Reorder, useDragControls } from "motion/react";
import type { ParsedUrlQuery } from "querystring";

import { Column, Row } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { FilterToggleButton } from "@/components/button/FilterToggleButton";
import { IconTextButton } from "@/components/button/IconTextButton";
import { Card } from "@/components/card/Card";
import { VideoSummaryCard } from "@/components/card/VideoSummaryCard";
import { SidebarContainer } from "@/components/container/SidebarContainer";
import { DescriptionList } from "@/components/description-list/DescriptionList";
import { PlaylistEditDialog } from "@/components/dialog/PlaylistEditDialog";
import { PlaylistTrackAddDialog } from "@/components/dialog/PlaylistTrackAddDialog";
import { PlaylistTrackRemoveDialog } from "@/components/dialog/PlaylistTrackRemoveDialog";
import { FeaturedTheme } from "@/components/featured-theme/FeaturedTheme";
import { TextArea } from "@/components/form/TextArea";
import { Icon } from "@/components/icon/Icon";
import { MultiCoverImage } from "@/components/image/MultiCoverImage";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/menu/Menu";
import { SearchFilterGroup } from "@/components/search-filter/SearchFilterGroup";
import { SearchFilterSortBy } from "@/components/search-filter/SearchFilterSortBy";
import { SEO } from "@/components/seo/SEO";
import { Text } from "@/components/text/Text";
import { Toast } from "@/components/toast/Toast";
import { Busy } from "@/components/utils/Busy";
import { Collapse } from "@/components/utils/Collapse";
import { HeightTransition } from "@/components/utils/HeightTransition";
import { InfiniteListFooter } from "@/components/utils/InfiniteListFooter";
import PlayerContext, {
    createWatchListItem,
    WATCH_LIST_ITEM_ENTRY,
    WATCH_LIST_ITEM_THEME,
    WATCH_LIST_ITEM_VIDEO,
} from "@/context/playerContext";
import { useToasts } from "@/context/toastContext";
import createApolloClient from "@/graphql/createApolloClient";
import { type FragmentType, getFragmentData, graphql } from "@/graphql/generated";
import useInfiniteScroll from "@/hooks/useInfiniteScroll";
import useToggle from "@/hooks/useToggle";
import theme from "@/theme";
import {
    ANIME_A_Z,
    ANIME_NEW_OLD,
    ANIME_OLD_NEW,
    ANIME_Z_A,
    getComparator,
    SONG_A_Z,
    SONG_Z_A,
    sortTransformed,
    UNSORTED,
} from "@/utils/comparators";
import createVideoSlug from "@/utils/createVideoSlug";
import { getErrorMessage } from "@/utils/errorHandling";
import extractImages from "@/utils/extractImages";
import type { SharedPageProps } from "@/utils/getSharedPageProps";
import getSharedPageProps from "@/utils/getSharedPageProps";
import type { Comparator } from "@/utils/types";

const StyledDesktopOnly = styled.div`
    gap: 24px;

    @media (max-width: ${theme.breakpoints.mobileMax}) {
        display: none;
    }
`;
const StyledHeader = styled.div`
    display: flex;
    align-items: center;
    gap: 16px;

    & > :last-child:not(:first-child) {
        margin-inline-start: auto;
    }
`;
const StyledReorderContainer = styled.div`
    // Hack to style the framer motion reorder component
    & > div {
        display: flex;
        flex-direction: column;
        gap: 16px;
    }
`;
const StyledSummaryCardWrapper = styled.div`
    position: relative;
`;
const StyledRank = styled.span`
    position: absolute;
    left: 0;
    top: 0;
    width: 32px;
    height: 32px;
    border-radius: 16px;

    display: flex;
    justify-content: center;
    align-items: center;

    font-size: 16px;
    color: ${theme.colors["text-primary"]};
    background-color: ${theme.colors["solid-on-card"]};
    transform: translate(-50%, -33%) rotate(-10deg);
`;

const RANK_DESC = "rank-desc";

const comparators = {
    [UNSORTED]: () => 0,
    [SONG_A_Z]: sortTransformed(getComparator(SONG_A_Z), (track) => track.entry.theme),
    [SONG_Z_A]: sortTransformed(getComparator(SONG_Z_A), (track) => track.entry.theme),
    [ANIME_A_Z]: sortTransformed(getComparator(ANIME_A_Z), (track) => track.entry.theme?.anime),
    [ANIME_Z_A]: sortTransformed(getComparator(ANIME_Z_A), (track) => track.entry.theme?.anime),
    [ANIME_OLD_NEW]: sortTransformed(getComparator(ANIME_OLD_NEW), (track) => track.entry.theme?.anime),
    [ANIME_NEW_OLD]: sortTransformed(getComparator(ANIME_NEW_OLD), (track) => track.entry.theme?.anime),
    [RANK_DESC]: (a, b) => b.rank - a.rank,
} satisfies Record<string, Comparator<ResultOf<typeof PLAYLIST_DETAIL_PAGE_TRACK> & { rank: number }>>;

export const PLAYLIST_DETAIL_PAGE_PLAYLIST = graphql(`
    fragment PlaylistDetailPagePlaylist on Playlist {
        ...PlaylistEditDialogPlaylist
        ...PlaylistTrackRemoveDialogPlaylist
        id
        name
        description
        visibility
        tracksCount
        user {
            id
            name
        }
    }
`);

export const PLAYLIST_DETAIL_PAGE_TRACK = graphql(`
    fragment PlaylistDetailPageTrack on PlaylistTrack {
        id
        video {
            ...VideoSummaryCardVideo
            ...WatchListItemVideo
            ...FeaturedThemeVideo
            ...PlaylistTrackAddDialogVideo
            ...PlaylistTrackRemoveDialogVideo
            id
        }
        entry {
            ...VideoSummaryCardEntry
            ...WatchListItemEntry
            ...FeaturedThemeEntry
            ...PlaylistTrackAddDialogEntry
            ...PlaylistTrackRemoveDialogEntry
            theme {
                ...VideoSummaryCardTheme
                ...WatchListItemTheme
                anime {
                    id
                    title {
                        romaji
                    }
                    year
                    season
                    imagesV2 {
                        ...extractImagesImage
                    }
                }
                song {
                    id
                    title {
                        romaji
                    }
                }
            }
        }
    }
`);

export const PLAYLIST_DETAIL_PAGE_PERMISSIONS = graphql(`
    fragment PlaylistDetailPagePermissions on PlaylistPermissions {
        canUpdate
        canDelete
        canReorderTracks
    }
`);

const TRACK_PAGE_SIZE = 50;
const TRACK_LOAD_ALL_PAGE_SIZE = 100;

const PLAYLIST_DETAIL_PAGE_QUERY = graphql(`
    query PlaylistDetailPagePlaylist($playlistId: String!, $pagination: PaginationInput) {
        playlist(id: $playlistId) {
            id
            ...PlaylistDetailPagePlaylist
            tracks(pagination: $pagination, sort: [POSITION]) {
                nodes {
                    id
                    ...PlaylistDetailPageTrack
                }
                pageInfo {
                    endCursor
                    hasNextPage
                }
            }
            permissions {
                ...PlaylistDetailPagePermissions
            }
        }
    }
`);

interface TrackPageInfo {
    endCursor?: string | null;
    hasNextPage: boolean;
}

interface PlaylistDetailPageProps extends SharedPageProps {
    playlist: FragmentType<typeof PLAYLIST_DETAIL_PAGE_PLAYLIST>;
    tracks: Array<FragmentType<typeof PLAYLIST_DETAIL_PAGE_TRACK>>;
    tracksPageInfo: TrackPageInfo;
    permissions: FragmentType<typeof PLAYLIST_DETAIL_PAGE_PERMISSIONS>;
}

interface PlaylistDetailPageParams extends ParsedUrlQuery {
    playlistId: string;
}

export default function PlaylistDetailPage({
    playlist: playlistFragment,
    tracks: tracksFragment,
    tracksPageInfo: initialTracksPageInfo,
    permissions: permissionsFragment,
}: PlaylistDetailPageProps) {
    const initialPlaylist = getFragmentData(PLAYLIST_DETAIL_PAGE_PLAYLIST, playlistFragment);

    const { setWatchList, setWatchListFactory, setCurrentWatchListItem } = useContext(PlayerContext);
    const router = useRouter();

    const {
        data: playlistData,
        client,
        fetchMore,
        updateQuery,
        networkStatus,
    } = useQuery(PLAYLIST_DETAIL_PAGE_QUERY, {
        variables: { playlistId: initialPlaylist.id, pagination: { first: TRACK_PAGE_SIZE } },
        notifyOnNetworkStatusChange: true,
    });

    const playlist = getFragmentData(PLAYLIST_DETAIL_PAGE_PLAYLIST, playlistData?.playlist ?? playlistFragment);
    const tracks = getFragmentData(PLAYLIST_DETAIL_PAGE_TRACK, playlistData?.playlist?.tracks.nodes ?? tracksFragment);
    const tracksPageInfo = playlistData?.playlist?.tracks.pageInfo ?? initialTracksPageInfo;
    const permissions = getFragmentData(
        PLAYLIST_DETAIL_PAGE_PERMISSIONS,
        playlistData?.playlist?.permissions ?? permissionsFragment,
    );

    if (!playlist) {
        location.reload();
        throw new Error("Playlist was removed or user lost auth.");
    }

    const [showFilter, toggleShowFilter] = useToggle();
    const [sortBy, setSortBy] = useState<keyof typeof comparators>(UNSORTED);
    const [pendingSortBy, setPendingSortBy] = useState<keyof typeof comparators>();
    const { dispatchToast } = useToasts();

    const [isDescriptionEditable, setDescriptionEditable] = useState(false);
    const [description, setDescription] = useState(playlist.description ?? "");

    const isRanking = playlist.name.startsWith("[#] ");

    const [tracksPrevious, setTracksPrevious] = useState(tracks);
    const [tracksSortedByUser, setTracksSortedByUser] = useState(tracks);
    const tracksRanked = useMemo(
        () => [...tracksSortedByUser].map((track, index) => ({ ...track, rank: index + 1 })),
        [tracksSortedByUser],
    );
    const tracksSorted = useMemo(() => [...tracksRanked].sort(comparators[sortBy]), [sortBy, tracksRanked]);

    const loadTrackPage = useCallback(
        (cursor: string) =>
            fetchMore({
                variables: { pagination: { first: TRACK_PAGE_SIZE, after: cursor } },
                updateQuery: (previous, { fetchMoreResult }) => {
                    if (!previous.playlist || !fetchMoreResult.playlist) return previous;

                    return {
                        playlist: {
                            ...previous.playlist,
                            tracks: {
                                ...fetchMoreResult.playlist.tracks,
                                nodes: [...previous.playlist.tracks.nodes, ...fetchMoreResult.playlist.tracks.nodes],
                            },
                        },
                    };
                },
            }),
        [fetchMore],
    );

    const loadRemainingTracks = useCallback(async () => {
        const nodes: Array<NonNullable<ResultOf<typeof PLAYLIST_DETAIL_PAGE_QUERY>["playlist"]>["tracks"]["nodes"]> =
            [];
        let pageInfo = tracksPageInfo;

        while (pageInfo.hasNextPage && pageInfo.endCursor) {
            const { data } = await client.query({
                query: PLAYLIST_DETAIL_PAGE_QUERY,
                variables: {
                    playlistId: initialPlaylist.id,
                    pagination: { first: TRACK_LOAD_ALL_PAGE_SIZE, after: pageInfo.endCursor },
                },
                fetchPolicy: "no-cache",
            });
            const page = data?.playlist?.tracks;

            if (!page) break;

            nodes.push(page.nodes);
            pageInfo = page.pageInfo;
        }

        const loaded = nodes.flat();

        updateQuery((_, { complete, previousData: previous }) => {
            if (!complete || !previous.playlist) return;

            const known = new Set(previous.playlist.tracks.nodes.map((track) => track.id));

            return {
                playlist: {
                    ...previous.playlist,
                    tracks: {
                        ...previous.playlist.tracks,
                        pageInfo: { ...previous.playlist.tracks.pageInfo, ...pageInfo },
                        nodes: [...previous.playlist.tracks.nodes, ...loaded.filter((track) => !known.has(track.id))],
                    },
                },
            };
        });

        return getFragmentData(PLAYLIST_DETAIL_PAGE_TRACK, loaded);
    }, [client, initialPlaylist.id, tracksPageInfo, updateQuery]);

    const loadAllTracksSorted = useCallback(async () => {
        const remaining = await loadRemainingTracks();
        const known = new Set(tracksSortedByUser.map((track) => track.id));
        const all = [...tracksSortedByUser, ...remaining.filter((track) => !known.has(track.id))];

        return all.map((track, index) => ({ ...track, rank: index + 1 })).sort(comparators[sortBy]);
    }, [loadRemainingTracks, sortBy, tracksSortedByUser]);

    const { loadMoreRef, paginationError, retry } = useInfiniteScroll({
        cursor: tracksPageInfo.endCursor,
        enabled:
            tracksPageInfo.hasNextPage &&
            sortBy === UNSORTED &&
            !pendingSortBy &&
            networkStatus === NetworkStatus.ready,
        loadMore: loadTrackPage,
    });

    async function changeSort(value: keyof typeof comparators) {
        if (value !== UNSORTED && tracksPageInfo.hasNextPage) {
            setPendingSortBy(value);

            try {
                await loadRemainingTracks();
            } catch (error) {
                dispatchToast("playlist-sort", <Toast>{getErrorMessage(error, "Unable to load all tracks.")}</Toast>);
                return;
            } finally {
                setPendingSortBy(undefined);
            }
        }

        startTransition(() => setSortBy(value));
    }

    const playAllAsync = useCallback(
        async (initiatingVideoIndex: number) => {
            const allTracks = await loadAllTracksSorted();
            const watchList = allTracks.map((track) =>
                createWatchListItem(
                    getFragmentData(WATCH_LIST_ITEM_VIDEO, track.video),
                    getFragmentData(WATCH_LIST_ITEM_ENTRY, track.entry),
                    getFragmentData(WATCH_LIST_ITEM_THEME, track.entry.theme),
                ),
            );
            setWatchList(watchList, true);
            setWatchListFactory(null);
            setCurrentWatchListItem(watchList[initiatingVideoIndex]);
        },
        [loadAllTracksSorted, setCurrentWatchListItem, setWatchList, setWatchListFactory],
    );

    const playAll = useCallback((index: number) => void playAllAsync(index), [playAllAsync]);

    const shuffleAllAsync = useCallback(async () => {
        const allTracks = await loadAllTracksSorted();

        if (allTracks.length === 0) {
            return;
        }
        const watchList = shuffle(
            allTracks.map((track) =>
                createWatchListItem(
                    getFragmentData(WATCH_LIST_ITEM_VIDEO, track.video),
                    getFragmentData(WATCH_LIST_ITEM_ENTRY, track.entry),
                    getFragmentData(WATCH_LIST_ITEM_THEME, track.entry.theme),
                ),
            ),
        );
        setWatchList(watchList, true);
        setWatchListFactory(null);
        setCurrentWatchListItem(watchList[0]);

        const { video, entry, theme } = watchList[0];
        const anime = theme?.anime;

        if (anime && entry && video) {
            const videoSlug = createVideoSlug(theme, entry, video);
            void router.push(`/anime/${anime.slug}/${videoSlug}`);
        }
    }, [loadAllTracksSorted, router, setCurrentWatchListItem, setWatchList, setWatchListFactory]);

    const shuffleAll = useCallback(() => void shuffleAllAsync(), [shuffleAllAsync]);

    const [updatePlaylistTrackMutation] = useMutation(
        graphql(`
            mutation UpdatePlaylistTrack($id: String!, $playlist: String!, $input: UpdatePlaylistTrackInput!) {
                updatePlaylistTrack(id: $id, playlist: $playlist, input: $input) {
                    id
                }
            }
        `),
    );

    const updateTrackOrderRemote = useCallback(
        async (trackId: string) => {
            const position = tracksSortedByUser.findIndex((track) => track.id === trackId) + 1;

            await updatePlaylistTrackMutation({
                variables: {
                    id: trackId,
                    playlist: playlist.id,
                    input: {
                        position: position,
                    },
                },
            });
        },
        [tracksSortedByUser, updatePlaylistTrackMutation, playlist.id],
    );

    const coverImageItems = useMemo(
        () =>
            tracks.flatMap((track) => {
                const anime = track.entry.theme?.anime;

                return anime ? [{ ...extractImages(anime.imagesV2), name: anime.title.romaji }] : [];
            }),
        [tracks],
    );

    if (tracks !== tracksPrevious) {
        setTracksPrevious(tracks);
        setTracksSortedByUser(tracks);
        return null;
    }

    const topRankedTrack = tracksRanked.find((track) => track.rank === 1);

    return (
        <>
            <SEO title={playlist.name} />
            <Text variant="h1">{playlist.name}</Text>
            <SidebarContainer>
                <Column style={{ "--gap": "24px" }}>
                    <StyledDesktopOnly>
                        <MultiCoverImage key={JSON.stringify(coverImageItems)} items={coverImageItems} />
                    </StyledDesktopOnly>
                    {permissions.canUpdate && (
                        <Column style={{ "--gap": "16px" }}>
                            <PlaylistEditDialog playlist={playlist} />
                            {!isDescriptionEditable && !description && (
                                <IconTextButton
                                    icon={faPlus}
                                    variant="solid"
                                    onClick={() => setDescriptionEditable(true)}
                                >
                                    Add Description
                                </IconTextButton>
                            )}
                        </Column>
                    )}
                    <DescriptionList>
                        <DescriptionList.Item title="Playlist by">
                            <Text link>{playlist.user.name}</Text>
                        </DescriptionList.Item>
                    </DescriptionList>
                </Column>
                <Column style={{ "--gap": "24px" }}>
                    {isDescriptionEditable || description ? (
                        <Description
                            playlist={playlist}
                            permissions={permissions}
                            description={description}
                            setDescription={setDescription}
                            isEditable={isDescriptionEditable}
                            setEditable={setDescriptionEditable}
                        />
                    ) : null}
                    {isRanking && topRankedTrack ? (
                        <FeaturedTheme
                            entry={tracks[0].entry}
                            video={tracks[0].video}
                            hasGrill={false}
                            card={
                                <PlaylistTrack
                                    playlist={playlist}
                                    track={topRankedTrack}
                                    permissions={permissions}
                                    isRanking={isRanking}
                                    onPlay={() => playAll(0)}
                                />
                            }
                            onPlay={() => playAll(0)}
                        />
                    ) : null}
                    <StyledHeader>
                        <Text variant="h2">
                            Themes
                            <Text color="text-disabled"> ({playlist.tracksCount})</Text>
                        </Text>
                        {tracksSorted.length > 0 && (
                            <IconTextButton icon={faShuffle} collapsible onClick={shuffleAll}>
                                Shuffle All
                            </IconTextButton>
                        )}
                        <FilterToggleButton onClick={toggleShowFilter} />
                    </StyledHeader>
                    <Collapse collapse={!showFilter}>
                        <SearchFilterGroup>
                            <SearchFilterSortBy
                                value={pendingSortBy ?? sortBy}
                                setValue={(value) => void changeSort(value)}
                            >
                                <SearchFilterSortBy.Option value={UNSORTED}>Custom</SearchFilterSortBy.Option>
                                <SearchFilterSortBy.Option value={RANK_DESC}>Reversed</SearchFilterSortBy.Option>
                                <SearchFilterSortBy.Option value={SONG_A_Z}>A ➜ Z (Song)</SearchFilterSortBy.Option>
                                <SearchFilterSortBy.Option value={SONG_Z_A}>Z ➜ A (Song)</SearchFilterSortBy.Option>
                                <SearchFilterSortBy.Option value={ANIME_A_Z}>A ➜ Z (Anime)</SearchFilterSortBy.Option>
                                <SearchFilterSortBy.Option value={ANIME_Z_A}>Z ➜ A (Anime)</SearchFilterSortBy.Option>
                                <SearchFilterSortBy.Option value={ANIME_OLD_NEW}>Old ➜ New</SearchFilterSortBy.Option>
                                <SearchFilterSortBy.Option value={ANIME_NEW_OLD}>New ➜ Old</SearchFilterSortBy.Option>
                            </SearchFilterSortBy>
                        </SearchFilterGroup>
                    </Collapse>
                    <PlaylistTrackList
                        playlist={playlist}
                        tracks={tracksSorted}
                        permissions={permissions}
                        isReorderable={sortBy === UNSORTED && permissions.canReorderTracks}
                        isRanking={isRanking}
                        playAll={playAll}
                        updateTrackOrderRemote={updateTrackOrderRemote}
                        updateTrackOrder={setTracksSortedByUser}
                    />
                    <InfiniteListFooter
                        loadMoreRef={loadMoreRef}
                        hasNextPage={tracksPageInfo.hasNextPage && sortBy === UNSORTED}
                        isLoadingMore={networkStatus === NetworkStatus.fetchMore || pendingSortBy !== undefined}
                        paginationError={paginationError}
                        retry={retry}
                    />
                </Column>
            </SidebarContainer>
        </>
    );
}

interface DescriptionProps {
    playlist: ResultOf<typeof PLAYLIST_DETAIL_PAGE_PLAYLIST>;
    permissions: ResultOf<typeof PLAYLIST_DETAIL_PAGE_PERMISSIONS>;
    description: string;
    setDescription: (newValue: string) => void;
    isEditable: boolean;
    setEditable: (newIsEditable: boolean) => void;
}

function Description({
    playlist,
    permissions,
    description,
    setDescription,
    isEditable,
    setEditable,
}: DescriptionProps) {
    const [isCollapsed, setCollapsed] = useState(true);

    const [isBusy, setBusy] = useState(false);
    const [error, setError] = useState("");

    const [updatePlaylistDescription] = useMutation(
        graphql(`
            mutation UpdatePlaylistDescription($id: String!, $input: UpdatePlaylistInput!) {
                updatePlaylist(id: $id, input: $input) {
                    id
                }
            }
        `),
        {
            refetchQueries: [PLAYLIST_DETAIL_PAGE_QUERY],
        },
    );

    async function submit() {
        setBusy(true);
        setError("");

        try {
            await updatePlaylistDescription({
                variables: {
                    id: playlist.id,
                    input: {
                        description,
                    },
                },
            });
        } catch (error: unknown) {
            if (!CombinedGraphQLErrors.is(error)) {
                throw error;
            }

            setError(error.message);

            return;
        } finally {
            setBusy(false);
        }

        setEditable(false);
    }

    function cancel() {
        setDescription(playlist.description ?? "");
        setEditable(false);
        setError("");
    }

    return (
        <>
            <StyledHeader>
                <Text variant="h2">Description</Text>
                {permissions.canUpdate ? (
                    isEditable ? (
                        <Row>
                            {!isBusy && (
                                <IconTextButton icon={faXmark} collapsible onClick={() => cancel()}>
                                    Cancel
                                </IconTextButton>
                            )}
                            <Busy isBusy={isBusy}>
                                <IconTextButton icon={faCheck} collapsible onClick={() => submit()}>
                                    Save
                                </IconTextButton>
                            </Busy>
                        </Row>
                    ) : (
                        <IconTextButton icon={faPen} collapsible onClick={() => setEditable(!isEditable)}>
                            Edit
                        </IconTextButton>
                    )
                ) : null}
            </StyledHeader>
            {permissions.canUpdate && isEditable ? (
                <div>
                    <TextArea
                        value={description}
                        onChange={(event) => setDescription(event.target.value)}
                        rows={5}
                        maxLength={1000}
                        placeholder="Write your description here"
                    />
                    <Text variant="small" color="text-muted">
                        {description.length} / 1000
                    </Text>
                </div>
            ) : (
                <Card $hoverable onClick={() => setCollapsed(!isCollapsed)}>
                    <HeightTransition>
                        <Text as="p" maxLines={isCollapsed ? 2 : undefined}>
                            {description}
                        </Text>
                    </HeightTransition>
                </Card>
            )}
            {error ? (
                <Text color="text-warning">
                    <strong>The playlist could not be updated: </strong>
                    {error}
                </Text>
            ) : null}
        </>
    );
}

interface PlaylistTrackListProps {
    playlist: ResultOf<typeof PLAYLIST_DETAIL_PAGE_PLAYLIST>;
    tracks: Array<ResultOf<typeof PLAYLIST_DETAIL_PAGE_TRACK> & { rank: number }>;
    permissions: ResultOf<typeof PLAYLIST_DETAIL_PAGE_PERMISSIONS>;
    isReorderable: boolean;
    isRanking: boolean;
    playAll: (index: number) => void;
    updateTrackOrderRemote: (trackId: string) => void;
    updateTrackOrder: (tracks: Array<ResultOf<typeof PLAYLIST_DETAIL_PAGE_TRACK> & { rank: number }>) => void;
}

const PlaylistTrackList = memo(function PlaylistTrackList({
    playlist,
    tracks,
    permissions,
    isReorderable,
    isRanking,
    playAll,
    updateTrackOrderRemote,
    updateTrackOrder,
}: PlaylistTrackListProps) {
    return (
        <StyledReorderContainer>
            {isReorderable ? (
                <Reorder.Group as="div" axis="y" values={tracks} onReorder={updateTrackOrder}>
                    {tracks.map((track, index) => (
                        <PlaylistTrack
                            key={track.id}
                            playlist={playlist}
                            track={track}
                            permissions={permissions}
                            isRanking={isRanking}
                            isDraggable
                            onPlay={() => playAll(index)}
                            onDragEnd={() => updateTrackOrderRemote(track.id)}
                        />
                    ))}
                </Reorder.Group>
            ) : (
                <div>
                    {tracks.map((track, index) => (
                        <PlaylistTrack
                            key={track.id}
                            playlist={playlist}
                            track={track}
                            permissions={permissions}
                            isRanking={isRanking}
                            onPlay={() => playAll(index)}
                        />
                    ))}
                </div>
            )}
        </StyledReorderContainer>
    );
});

const StyledDragHandle = styled(Icon)`
    cursor: grab;
    user-select: none;
    touch-action: none;

    &:active:hover {
        cursor: grabbing;
    }
`;

interface PlaylistTrackProps {
    playlist: ResultOf<typeof PLAYLIST_DETAIL_PAGE_PLAYLIST>;
    track: ResultOf<typeof PLAYLIST_DETAIL_PAGE_TRACK> & { rank: number };
    permissions: ResultOf<typeof PLAYLIST_DETAIL_PAGE_PERMISSIONS>;
    isRanking: boolean;
    isDraggable?: boolean;
    onPlay: () => void;
    onDragEnd?: () => void;
}

function PlaylistTrack({
    playlist,
    track,
    permissions,
    isRanking,
    isDraggable,
    onPlay,
    onDragEnd,
}: PlaylistTrackProps) {
    const { watchList, addWatchListItem, addWatchListItemNext } = useContext(PlayerContext);
    const controls = useDragControls();

    const element = (
        <StyledSummaryCardWrapper key={track.id}>
            <VideoSummaryCard
                video={track.video}
                entry={track.entry}
                theme={track.entry.theme}
                onPlay={() => onPlay()}
                menu={
                    <Menu modal={false}>
                        <MenuTrigger asChild>
                            <Button variant="silent" isCircle>
                                <Icon icon={faEllipsisVertical} />
                            </Button>
                        </MenuTrigger>
                        <MenuContent>
                            <PlaylistTrackAddDialog
                                video={track.video}
                                entry={track.entry}
                                trigger={
                                    <MenuItem onSelect={(event) => event.preventDefault()}>
                                        <Icon icon={faPlus} color="text-disabled" />
                                        <Text>Add to another Playlist</Text>
                                    </MenuItem>
                                }
                            />
                            {watchList.length ? (
                                <>
                                    <MenuSeparator />
                                    <MenuItem
                                        onSelect={() =>
                                            addWatchListItem(
                                                getFragmentData(WATCH_LIST_ITEM_VIDEO, track.video),
                                                getFragmentData(WATCH_LIST_ITEM_ENTRY, track.entry),
                                                getFragmentData(WATCH_LIST_ITEM_THEME, track.entry.theme),
                                            )
                                        }
                                    >
                                        <Icon icon={faArrowTurnDown} color="text-disabled" />
                                        <Text>Add to Watch List</Text>
                                    </MenuItem>
                                    <MenuItem
                                        onSelect={() =>
                                            addWatchListItemNext(
                                                getFragmentData(WATCH_LIST_ITEM_VIDEO, track.video),
                                                getFragmentData(WATCH_LIST_ITEM_ENTRY, track.entry),
                                                getFragmentData(WATCH_LIST_ITEM_THEME, track.entry.theme),
                                            )
                                        }
                                    >
                                        <Icon icon={faArrowTurnUp} color="text-disabled" />
                                        <Text>Play Next</Text>
                                    </MenuItem>
                                </>
                            ) : null}
                            {permissions.canDelete ? (
                                <>
                                    <MenuSeparator />
                                    <PlaylistTrackRemoveDialog
                                        playlist={playlist}
                                        trackId={track.id}
                                        video={track.video}
                                        entry={track.entry}
                                        trigger={
                                            <MenuItem onSelect={(event) => event.preventDefault()}>
                                                <Icon icon={faTrash} color="text-disabled" />
                                                <Text>Remove from Playlist</Text>
                                            </MenuItem>
                                        }
                                    />
                                </>
                            ) : null}
                        </MenuContent>
                    </Menu>
                }
                append={
                    isDraggable ? (
                        <StyledDragHandle
                            icon={faGripVertical}
                            color="text-disabled"
                            onPointerDown={(event) => controls.start(event)}
                        />
                    ) : null
                }
            />
            {isRanking ? (
                <StyledRank>{track.rank === 1 ? <Icon icon={faTrophy} color="gold" /> : `#${track.rank}`}</StyledRank>
            ) : null}
        </StyledSummaryCardWrapper>
    );

    if (isDraggable) {
        return (
            <Reorder.Item
                as="div"
                value={track}
                dragListener={false}
                dragControls={controls}
                onDragEnd={() => onDragEnd?.()}
            >
                {element}
            </Reorder.Item>
        );
    }

    return element;
}

export const getServerSideProps: GetServerSideProps<PlaylistDetailPageProps, PlaylistDetailPageParams> = async ({
    params,
    req,
}) => {
    if (!params) {
        return { notFound: true };
    }

    const client = createApolloClient(req);

    const { data } = await client.query({
        query: graphql(`
            query PlaylistDetailPage($playlistId: String!) {
                playlist(id: $playlistId) {
                    ...PlaylistDetailPagePlaylist
                    tracks(pagination: { first: 50 }, sort: [POSITION]) {
                        nodes {
                            ...PlaylistDetailPageTrack
                            id
                        }
                        pageInfo {
                            endCursor
                            hasNextPage
                        }
                    }
                    permissions {
                        ...PlaylistDetailPagePermissions
                    }
                }
            }
        `),
        variables: { playlistId: params.playlistId },
    });

    if (!data?.playlist) {
        return {
            notFound: true,
        };
    }

    return {
        props: {
            ...getSharedPageProps(),
            playlist: data.playlist,
            tracks: data.playlist.tracks.nodes,
            tracksPageInfo: {
                endCursor: data.playlist.tracks.pageInfo.endCursor ?? null,
                hasNextPage: data.playlist.tracks.pageInfo.hasNextPage,
            },
            permissions: data.playlist.permissions,
        },
    };
};
