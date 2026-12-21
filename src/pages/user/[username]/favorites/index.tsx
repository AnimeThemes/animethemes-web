import { memo, startTransition, useCallback, useContext, useMemo, useState } from "react";
import styled from "styled-components";
import type { GetServerSideProps } from "next";
import { useRouter } from "next/router";

import { NetworkStatus } from "@apollo/client";
import { useMutation, useQuery } from "@apollo/client/react";
import {
    faArrowTurnDown,
    faArrowTurnUp,
    faEllipsisVertical,
    faGripVertical,
    faPlus,
    faShuffle,
    faTrash,
} from "@fortawesome/free-solid-svg-icons";
import type { ResultOf } from "@graphql-typed-document-node/core";
import { shuffle } from "lodash-es";
import { Reorder, useDragControls } from "motion/react";
import type { ParsedUrlQuery } from "querystring";

import { Column } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { FilterToggleButton } from "@/components/button/FilterToggleButton";
import { IconTextButton } from "@/components/button/IconTextButton";
import { VideoSummaryCard } from "@/components/card/VideoSummaryCard";
import { SidebarContainer } from "@/components/container/SidebarContainer";
import { DescriptionList } from "@/components/description-list/DescriptionList";
import { PlaylistTrackAddDialog } from "@/components/dialog/PlaylistTrackAddDialog";
import { Icon } from "@/components/icon/Icon";
import { MultiCoverImage } from "@/components/image/MultiCoverImage";
import { Menu, MenuContent, MenuItem, MenuSeparator, MenuTrigger } from "@/components/menu/Menu";
import { SearchFilterGroup } from "@/components/search-filter/SearchFilterGroup";
import { SearchFilterSortBy } from "@/components/search-filter/SearchFilterSortBy";
import { SEO } from "@/components/seo/SEO";
import { Text } from "@/components/text/Text";
import { Toast } from "@/components/toast/Toast";
import { Collapse } from "@/components/utils/Collapse";
import { InfiniteListFooter } from "@/components/utils/InfiniteListFooter";
import PlayerContext, {
    createWatchListItem,
    WATCH_LIST_ITEM_ENTRY,
    WATCH_LIST_ITEM_THEME,
    WATCH_LIST_ITEM_VIDEO,
} from "@/context/playerContext";
import { useToasts } from "@/context/toastContext";
import createApolloClient from "@/graphql/createApolloClient";
import { getFragmentData, graphql } from "@/graphql/generated";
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

const comparators = {
    [UNSORTED]: () => 0,
    [SONG_A_Z]: sortTransformed(getComparator(SONG_A_Z), (favorite) => favorite.entry.theme),
    [SONG_Z_A]: sortTransformed(getComparator(SONG_Z_A), (favorite) => favorite.entry.theme),
    [ANIME_A_Z]: sortTransformed(getComparator(ANIME_A_Z), (favorite) => favorite.entry.theme?.anime),
    [ANIME_Z_A]: sortTransformed(getComparator(ANIME_Z_A), (favorite) => favorite.entry.theme?.anime),
    [ANIME_OLD_NEW]: sortTransformed(getComparator(ANIME_OLD_NEW), (favorite) => favorite.entry.theme?.anime),
    [ANIME_NEW_OLD]: sortTransformed(getComparator(ANIME_NEW_OLD), (favorite) => favorite.entry.theme?.anime),
} satisfies Record<string, Comparator<ResultOf<typeof FAVORITES_PAGE_FAVORITE>>>;

export const FAVORITES_PAGE_FAVORITE = graphql(`
    fragment FavoritesPageFavorite on Favorite {
        id
        position
        entry: favoriteable {
            __typename
            ... on Entry {
                id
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
                videos {
                    nodes {
                        ...VideoSummaryCardVideo
                        ...WatchListItemVideo
                        ...PlaylistTrackAddDialogVideo
                        ...PlaylistTrackRemoveDialogVideo
                        id
                    }
                }
            }
        }
    }
`);

const FAVORITE_PAGE_SIZE = 50;
const FAVORITE_LOAD_ALL_PAGE_SIZE = 100;

export const FAVORITES_PAGE_QUERY = graphql(`
    query UserFavoritesPage($name: String!, $pagination: PaginationInput) {
        user(name: $name) {
            id
            name
            favoritesCount
            permissions {
                canUpdateFavorites
                canDeleteFavorites
            }
            favorites(pagination: $pagination, sort: [POSITION]) {
                nodes {
                    id
                    ...FavoritesPageFavorite
                }
                pageInfo {
                    endCursor
                    hasNextPage
                }
            }
        }
    }
`);

interface FavoritePageInfo {
    endCursor?: string | null;
    hasNextPage: boolean;
}

interface FavoritesPageProps extends SharedPageProps {
    username: string;
    favorites: Array<ResultOf<typeof FAVORITES_PAGE_FAVORITE>>;
    favoritesPageInfo: FavoritePageInfo;
    favoritesCount: number;
    canUpdateFavorites: boolean;
    canDeleteFavorites: boolean;
}

interface FavoritesPageParams extends ParsedUrlQuery {
    username: string;
}

export default function FavoritesPage({
    username,
    favorites: favoriteFragments,
    favoritesPageInfo: initialFavoritesPageInfo,
    favoritesCount: initialFavoritesCount,
    canUpdateFavorites: initialCanUpdate,
    canDeleteFavorites: initialCanDelete,
}: FavoritesPageProps) {
    const { data, client, fetchMore, updateQuery, networkStatus } = useQuery(FAVORITES_PAGE_QUERY, {
        variables: { name: username, pagination: { first: FAVORITE_PAGE_SIZE } },
        notifyOnNetworkStatusChange: true,
    });

    const favoriteNodes = data?.user?.favorites.nodes;
    const favorites = useMemo(
        () => (favoriteNodes ? extractValidFavorites(favoriteNodes) : null) ?? favoriteFragments,
        [favoriteNodes, favoriteFragments],
    );
    const favoritesPageInfo = data?.user?.favorites.pageInfo ?? initialFavoritesPageInfo;
    const favoritesCount = data?.user?.favoritesCount ?? initialFavoritesCount;
    const canReorder = data?.user?.permissions?.canUpdateFavorites ?? initialCanUpdate;
    const canDelete = data?.user?.permissions?.canDeleteFavorites ?? initialCanDelete;

    const { setWatchList, setWatchListFactory, setCurrentWatchListItem } = useContext(PlayerContext);
    const router = useRouter();

    const [showFilter, toggleShowFilter] = useToggle();
    const [sortBy, setSortBy] = useState<keyof typeof comparators>(UNSORTED);
    const [pendingSortBy, setPendingSortBy] = useState<keyof typeof comparators>();
    const { dispatchToast } = useToasts();

    const [favoritesPrevious, setFavoritesPrevious] = useState(favorites);
    const [favoritesSortedByUser, setFavoritesSortedByUser] = useState(favorites);
    const favoritesSorted = useMemo(
        () => [...favoritesSortedByUser].sort(comparators[sortBy]),
        [sortBy, favoritesSortedByUser],
    );

    const loadFavoritePage = useCallback(
        (cursor: string) =>
            fetchMore({
                variables: { pagination: { first: FAVORITE_PAGE_SIZE, after: cursor } },
                updateQuery: (previous, { fetchMoreResult }) => {
                    if (!previous.user || !fetchMoreResult.user) return previous;

                    return {
                        user: {
                            ...previous.user,
                            favorites: {
                                ...fetchMoreResult.user.favorites,
                                nodes: [...previous.user.favorites.nodes, ...fetchMoreResult.user.favorites.nodes],
                            },
                        },
                    };
                },
            }),
        [fetchMore],
    );

    const loadRemainingFavorites = useCallback(async () => {
        const nodes: Array<NonNullable<ResultOf<typeof FAVORITES_PAGE_QUERY>["user"]>["favorites"]["nodes"]> = [];
        let pageInfo = favoritesPageInfo;

        while (pageInfo.hasNextPage && pageInfo.endCursor) {
            const { data } = await client.query({
                query: FAVORITES_PAGE_QUERY,
                variables: {
                    name: username,
                    pagination: { first: FAVORITE_LOAD_ALL_PAGE_SIZE, after: pageInfo.endCursor },
                },
                fetchPolicy: "no-cache",
            });
            const page = data?.user?.favorites;

            if (!page) break;

            nodes.push(page.nodes);
            pageInfo = page.pageInfo;
        }

        const loaded = nodes.flat();

        updateQuery((_, { complete, previousData: previous }) => {
            if (!complete || !previous.user) return;

            const known = new Set(previous.user.favorites.nodes.map((favorite) => favorite.id));

            return {
                user: {
                    ...previous.user,
                    favorites: {
                        ...previous.user.favorites,
                        pageInfo: { ...previous.user.favorites.pageInfo, ...pageInfo },
                        nodes: [
                            ...previous.user.favorites.nodes,
                            ...loaded.filter((favorite) => !known.has(favorite.id)),
                        ],
                    },
                },
            };
        });

        return extractValidFavorites(loaded) ?? [];
    }, [client, favoritesPageInfo, updateQuery, username]);

    const loadAllFavoritesSorted = useCallback(async () => {
        const remaining = await loadRemainingFavorites();
        const known = new Set(favoritesSortedByUser.map((favorite) => favorite.id));

        return [...favoritesSortedByUser, ...remaining.filter((favorite) => !known.has(favorite.id))].sort(
            comparators[sortBy],
        );
    }, [favoritesSortedByUser, loadRemainingFavorites, sortBy]);

    const { loadMoreRef, paginationError, retry } = useInfiniteScroll({
        cursor: favoritesPageInfo.endCursor,
        enabled:
            favoritesPageInfo.hasNextPage &&
            sortBy === UNSORTED &&
            !pendingSortBy &&
            networkStatus === NetworkStatus.ready,
        loadMore: loadFavoritePage,
    });

    async function changeSort(value: keyof typeof comparators) {
        if (value !== UNSORTED && favoritesPageInfo.hasNextPage) {
            setPendingSortBy(value);

            try {
                await loadRemainingFavorites();
            } catch (error) {
                dispatchToast(
                    "favorites-sort",
                    <Toast>{getErrorMessage(error, "Unable to load all favorites.")}</Toast>,
                );
                return;
            } finally {
                setPendingSortBy(undefined);
            }
        }

        startTransition(() => setSortBy(value));
    }

    const playAllAsync = useCallback(
        async (initiatingVideoIndex: number) => {
            const allFavorites = await loadAllFavoritesSorted();
            const watchList = allFavorites.map((favorite) =>
                createWatchListItem(
                    getFragmentData(WATCH_LIST_ITEM_VIDEO, favorite.entry.videos.nodes[0]),
                    getFragmentData(WATCH_LIST_ITEM_ENTRY, favorite.entry),
                    getFragmentData(WATCH_LIST_ITEM_THEME, favorite.entry.theme),
                ),
            );
            setWatchList(watchList, true);
            setWatchListFactory(null);
            setCurrentWatchListItem(watchList[initiatingVideoIndex]);
        },
        [loadAllFavoritesSorted, setCurrentWatchListItem, setWatchList, setWatchListFactory],
    );

    const playAll = useCallback((index: number) => void playAllAsync(index), [playAllAsync]);

    const shuffleAllAsync = useCallback(async () => {
        const allFavorites = await loadAllFavoritesSorted();

        if (allFavorites.length === 0) {
            return;
        }
        const watchList = shuffle(
            allFavorites.map((favorite) =>
                createWatchListItem(
                    getFragmentData(WATCH_LIST_ITEM_VIDEO, favorite.entry.videos.nodes[0]),
                    getFragmentData(WATCH_LIST_ITEM_ENTRY, favorite.entry),
                    getFragmentData(WATCH_LIST_ITEM_THEME, favorite.entry.theme),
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
    }, [loadAllFavoritesSorted, router, setCurrentWatchListItem, setWatchList, setWatchListFactory]);

    const shuffleAll = useCallback(() => void shuffleAllAsync(), [shuffleAllAsync]);

    const [updateFavoriteMutation] = useMutation(
        graphql(`
            mutation UpdateFavorite($id: Int!, $input: UpdateFavoriteInput!) {
                updateFavorite(id: $id, input: $input) {
                    id
                }
            }
        `),
    );

    const updateFavoriteOrderRemote = useCallback(
        async (favoriteId: number) => {
            const position = favoritesSortedByUser.findIndex((favorite) => favorite.id === favoriteId) + 1;

            await updateFavoriteMutation({
                variables: {
                    id: favoriteId,
                    input: {
                        position: position,
                    },
                },
            });
        },
        [favoritesSortedByUser, updateFavoriteMutation],
    );

    const coverImageItems = useMemo(
        () =>
            favorites.flatMap((favorite) => {
                const anime = favorite.entry.theme?.anime;

                return anime ? [{ ...extractImages(anime.imagesV2), name: anime.title.romaji }] : [];
            }),
        [favorites],
    );

    if (favorites !== favoritesPrevious) {
        setFavoritesPrevious(favorites);
        setFavoritesSortedByUser(favorites);
        return null;
    }

    return (
        <>
            <SEO title={`${username}'s Favorites`} />
            <Text variant="h1">{username}&apos;s Favorites</Text>
            <SidebarContainer>
                <Column style={{ "--gap": "24px" }}>
                    <StyledDesktopOnly>
                        <MultiCoverImage key={JSON.stringify(coverImageItems)} items={coverImageItems} />
                    </StyledDesktopOnly>
                    <DescriptionList>
                        <DescriptionList.Item title="Favorites of">
                            <Text link>{username}</Text>
                        </DescriptionList.Item>
                    </DescriptionList>
                </Column>
                <Column style={{ "--gap": "24px" }}>
                    <StyledHeader>
                        <Text variant="h2">
                            Themes
                            <Text color="text-disabled"> ({favoritesCount})</Text>
                        </Text>
                        {favorites.length > 0 && (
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
                                <SearchFilterSortBy.Option value={UNSORTED}>Unsorted</SearchFilterSortBy.Option>
                                <SearchFilterSortBy.Option value={SONG_A_Z}>A ➜ Z (Song)</SearchFilterSortBy.Option>
                                <SearchFilterSortBy.Option value={SONG_Z_A}>Z ➜ A (Song)</SearchFilterSortBy.Option>
                                <SearchFilterSortBy.Option value={ANIME_A_Z}>A ➜ Z (Anime)</SearchFilterSortBy.Option>
                                <SearchFilterSortBy.Option value={ANIME_Z_A}>Z ➜ A (Anime)</SearchFilterSortBy.Option>
                                <SearchFilterSortBy.Option value={ANIME_OLD_NEW}>Old ➜ New</SearchFilterSortBy.Option>
                                <SearchFilterSortBy.Option value={ANIME_NEW_OLD}>New ➜ Old</SearchFilterSortBy.Option>
                            </SearchFilterSortBy>
                        </SearchFilterGroup>
                    </Collapse>
                    <FavoritesEntryList
                        favorites={favoritesSorted}
                        isReorderable={canReorder && sortBy === UNSORTED}
                        canDelete={canDelete}
                        playAll={playAll}
                        updateFavoriteOrderRemote={updateFavoriteOrderRemote}
                        updateFavoriteOrder={setFavoritesSortedByUser}
                    />
                    <InfiniteListFooter
                        loadMoreRef={loadMoreRef}
                        hasNextPage={favoritesPageInfo.hasNextPage && sortBy === UNSORTED}
                        isLoadingMore={networkStatus === NetworkStatus.fetchMore || pendingSortBy !== undefined}
                        paginationError={paginationError}
                        retry={retry}
                    />
                </Column>
            </SidebarContainer>
        </>
    );
}

interface FavoritesEntryListProps {
    favorites: Array<ResultOf<typeof FAVORITES_PAGE_FAVORITE>>;
    isReorderable: boolean;
    canDelete: boolean;
    playAll: (index: number) => void;
    updateFavoriteOrderRemote: (favoriteId: number) => void;
    updateFavoriteOrder: (favorites: Array<ResultOf<typeof FAVORITES_PAGE_FAVORITE>>) => void;
}

const FavoritesEntryList = memo(function FavoritesEntryList({
    favorites,
    isReorderable,
    canDelete,
    playAll,
    updateFavoriteOrderRemote,
    updateFavoriteOrder,
}: FavoritesEntryListProps) {
    return (
        <StyledReorderContainer>
            {isReorderable ? (
                <Reorder.Group as="div" axis="y" values={favorites} onReorder={updateFavoriteOrder}>
                    {favorites.map((favorite, index) => (
                        <FavoritesEntry
                            key={favorite.id}
                            favorite={favorite}
                            canDelete={canDelete}
                            isDraggable
                            onPlay={() => playAll(index)}
                            onDragEnd={() => updateFavoriteOrderRemote(favorite.id)}
                        />
                    ))}
                </Reorder.Group>
            ) : (
                <div>
                    {favorites.map((favorite, index) => (
                        <FavoritesEntry
                            key={favorite.id}
                            favorite={favorite}
                            canDelete={canDelete}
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

interface FavoritesEntryProps {
    favorite: ResultOf<typeof FAVORITES_PAGE_FAVORITE>;
    canDelete: boolean;
    isDraggable?: boolean;
    onPlay: () => void;
    onDragEnd?: () => void;
}

function FavoritesEntry({ favorite, canDelete, isDraggable, onPlay, onDragEnd }: FavoritesEntryProps) {
    const { watchList, addWatchListItem, addWatchListItemNext } = useContext(PlayerContext);
    const controls = useDragControls();

    const entry = favorite.entry;
    const video = entry.videos.nodes[0];
    const theme = entry.theme;

    const [toggleFavorite] = useMutation(
        graphql(`
            mutation ToggleFavorite($entryId: Int!) {
                toggleFavorite(favorite: { entry: $entryId }) {
                    id
                }
            }
        `),
        {
            variables: { entryId: entry.id },
            update: (cache) => {
                const meData = cache.readQuery({
                    query: graphql(`
                        query FavoritesPageReadMe {
                            me {
                                id
                            }
                        }
                    `),
                });

                if (!meData?.me) {
                    return;
                }

                cache.updateFragment(
                    {
                        id: cache.identify(meData.me),
                        fragment: graphql(`
                            fragment FavoritesPageUpdateMe on Me {
                                id
                                favorites {
                                    id
                                    favoriteable {
                                        __typename
                                        ... on Entry {
                                            id
                                        }
                                    }
                                }
                            }
                        `),
                    },
                    (me) =>
                        me
                            ? {
                                  ...me,
                                  favorites: me.favorites.filter(
                                      (favorite) =>
                                          favorite.favoriteable.__typename === "Entry" &&
                                          favorite.favoriteable.id !== entry.id,
                                  ),
                              }
                            : undefined,
                );
            },
            optimisticResponse: {
                toggleFavorite: null,
            },
            refetchQueries: ["UserFavoritesPage"],
        },
    );

    const element = (
        <VideoSummaryCard
            video={video}
            entry={entry}
            theme={theme}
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
                            video={video}
                            entry={entry}
                            trigger={
                                <MenuItem onSelect={(event) => event.preventDefault()}>
                                    <Icon icon={faPlus} color="text-disabled" />
                                    <Text>Add to Playlist</Text>
                                </MenuItem>
                            }
                        />
                        {watchList.length ? (
                            <>
                                <MenuSeparator />
                                <MenuItem
                                    onSelect={() =>
                                        addWatchListItem(
                                            getFragmentData(WATCH_LIST_ITEM_VIDEO, video),
                                            getFragmentData(WATCH_LIST_ITEM_ENTRY, entry),
                                            getFragmentData(WATCH_LIST_ITEM_THEME, theme),
                                        )
                                    }
                                >
                                    <Icon icon={faArrowTurnDown} color="text-disabled" />
                                    <Text>Add to Watch List</Text>
                                </MenuItem>
                                <MenuItem
                                    onSelect={() =>
                                        addWatchListItemNext(
                                            getFragmentData(WATCH_LIST_ITEM_VIDEO, video),
                                            getFragmentData(WATCH_LIST_ITEM_ENTRY, entry),
                                            getFragmentData(WATCH_LIST_ITEM_THEME, theme),
                                        )
                                    }
                                >
                                    <Icon icon={faArrowTurnUp} color="text-disabled" />
                                    <Text>Play Next</Text>
                                </MenuItem>
                            </>
                        ) : null}
                        {canDelete ? (
                            <>
                                <MenuSeparator />
                                <MenuItem onSelect={() => toggleFavorite()}>
                                    <Icon icon={faTrash} color="text-disabled" />
                                    <Text>Remove from Favorites</Text>
                                </MenuItem>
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
    );

    if (isDraggable) {
        return (
            <Reorder.Item
                as="div"
                value={favorite}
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

export const getServerSideProps: GetServerSideProps<FavoritesPageProps, FavoritesPageParams> = async ({
    params,
    req,
}) => {
    if (!params) {
        return { notFound: true };
    }

    const client = createApolloClient(req);

    const { data } = await client.query({
        query: FAVORITES_PAGE_QUERY,
        variables: { name: params.username, pagination: { first: FAVORITE_PAGE_SIZE } },
    });

    const favorites = extractValidFavorites(data?.user?.favorites.nodes);

    if (!favorites || !data?.user) {
        return {
            notFound: true,
        };
    }

    return {
        props: {
            ...getSharedPageProps(),
            username: data.user.name,
            favorites: favorites,
            favoritesCount: data.user.favoritesCount,
            favoritesPageInfo: {
                endCursor: data.user.favorites.pageInfo.endCursor ?? null,
                hasNextPage: data.user.favorites.pageInfo.hasNextPage,
            },
            canUpdateFavorites: data.user.permissions?.canUpdateFavorites ?? false,
            canDeleteFavorites: data.user.permissions?.canDeleteFavorites ?? false,
        },
    };
};

function extractValidFavorites(
    nodes: NonNullable<ResultOf<typeof FAVORITES_PAGE_QUERY>["user"]>["favorites"]["nodes"] | undefined,
) {
    const favorites = getFragmentData(FAVORITES_PAGE_FAVORITE, nodes);

    if (!favorites) {
        return null;
    }

    return (
        favorites.flatMap((favorite) => {
            if (favorite.entry.__typename !== "Entry") {
                return [];
            }
            if (favorite.entry.videos.nodes.length === 0) {
                return [];
            }
            return [favorite];
        }) ?? null
    );
}
