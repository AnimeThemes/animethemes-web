import { memo, useEffect, useState } from "react";
import styled, { css } from "styled-components";
import type { GetServerSideProps } from "next";
import Link from "next/link";

import { useMutation, useQuery } from "@apollo/client/react";
import {
    faChevronDown,
    faCircleExclamation,
    faEllipsisVertical,
    faHeart,
    faPen,
    faRightFromBracket,
    faTrash,
} from "@fortawesome/free-solid-svg-icons";

import { Column, Row } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { IconTextButton } from "@/components/button/IconTextButton";
import { Card } from "@/components/card/Card";
import PlaylistSummaryCard from "@/components/card/PlaylistSummaryCard";
import { SubmissionSummaryCard, SubmissionSummaryHeader } from "@/components/card/SubmissionSummaryCard";
import { SummaryCard } from "@/components/card/SummaryCard2";
import { VideoSummaryCard } from "@/components/card/VideoSummaryCard";
import { LoginDialog } from "@/components/dialog/LoginDialog";
import { PasswordChangeDialog } from "@/components/dialog/PasswordChangeDialog";
import { PlaylistAddDialog } from "@/components/dialog/PlaylistAddDialog";
import { PlaylistEditDialog } from "@/components/dialog/PlaylistEditDialog";
import { PlaylistRemoveDialog } from "@/components/dialog/PlaylistRemoveDialog";
import { RegisterDialog } from "@/components/dialog/RegisterDialog";
import { UserInformationDialog } from "@/components/dialog/UserInformationDialog";
import { Icon } from "@/components/icon/Icon";
import { ProfileImage } from "@/components/image/ProfileImage";
import { Listbox, ListboxOption } from "@/components/listbox/Listbox";
import { Menu, MenuContent, MenuItem, MenuTrigger } from "@/components/menu/Menu";
import { SearchFilter } from "@/components/search-filter/SearchFilter";
import { SearchFilterGroup } from "@/components/search-filter/SearchFilterGroup";
import { SEO } from "@/components/seo/SEO";
import { SubmissionTypeFilter } from "@/components/submission/SubmissionTypeFilter";
import { Text } from "@/components/text/Text";
import { Busy } from "@/components/utils/Busy";
import createApolloClient from "@/graphql/createApolloClient";
import { type FragmentType, getFragmentData, graphql } from "@/graphql/generated";
import type { SubmissionType } from "@/graphql/generated/graphql";
import useAuth from "@/hooks/useAuth";
import useSetting from "@/hooks/useSetting";
import theme from "@/theme";
import type { SharedPageProps } from "@/utils/getSharedPageProps";
import getSharedPageProps from "@/utils/getSharedPageProps";
import { ColorTheme, FeaturedThemePreview, ShowAnnouncements } from "@/utils/settings";

const StyledProfileGrid = styled.div`
    --columns: 2;

    display: grid;
    grid-template-columns: repeat(var(--columns), 1fr);
    grid-gap: 24px 128px;

    @media (max-width: ${theme.breakpoints.mobileMax}) {
        --columns: 1;
    }
`;

const StyledSubmissionViewport = styled.div`
    min-width: 0;
    overflow-x: auto;
`;

const StyledSubmissionTable = styled(Column)`
    --gap: 12px;
    min-width: 52rem;
`;

const PROFILE_SUBMISSIONS_QUERY = graphql(`
    query ProfileSubmissions($type: SubmissionType) {
        me {
            id
            submissions(pagination: { first: 3 }, type: $type, sort: [CREATED_AT_DESC]) {
                nodes {
                    id
                    ...SubmissionSummaryCardSubmission
                }
            }
        }
    }
`);

function ProfileSubmissions({ username }: { username: string }) {
    const [type, setType] = useState<SubmissionType | null>(null);
    const { data, loading, error } = useQuery(PROFILE_SUBMISSIONS_QUERY, {
        variables: { type },
        fetchPolicy: "no-cache",
    });
    const submissions = data?.me?.submissions.nodes ?? [];

    let content;
    if (loading && !data) {
        content = <Text role="status">Loading submissions…</Text>;
    } else if (error) {
        content = (
            <Text role="alert" color="text-warning">
                {error.message}
            </Text>
        );
    } else if (submissions.length) {
        content = (
            <StyledSubmissionViewport>
                <StyledSubmissionTable>
                    <SubmissionSummaryHeader hideModerator type={type ?? undefined} />
                    {submissions.map((submission) => (
                        <SubmissionSummaryCard key={submission.id} submission={submission} hideModerator />
                    ))}
                </StyledSubmissionTable>
            </StyledSubmissionViewport>
        );
    } else {
        content = <Text color="text-muted">You have not sent any submissions yet.</Text>;
    }

    return (
        <Column style={{ "--gap": "24px", marginTop: 48 }}>
            <Row $wrap style={{ "--justify-content": "space-between", "--align-items": "center", "--gap": "16px" }}>
                <Text variant="h2">Submissions</Text>
                <SubmissionTypeFilter value={type} onChange={setType} />
            </Row>
            <Column style={{ "--gap": "12px" }}>
                {content}
                <ViewAllLink href={`/user/${encodeURIComponent(username)}/submissions`} title="View all submissions" />
            </Column>
        </Column>
    );
}

function ViewAllLink({ href, title }: { href: string; title: string }) {
    return (
        <Row style={{ "--justify-content": "center" }}>
            <Button asChild variant="silent" isCircle title={title}>
                <Link href={href}>
                    <Icon icon={faChevronDown} />
                </Link>
            </Button>
        </Row>
    );
}

const StyledHeader = styled.div`
    display: flex;
    justify-content: space-between;
    align-items: center;
`;

const StyledHeaderTop = styled(StyledHeader)`
    isolation: isolate;
    padding: 32px 0;
    gap: 32px;
    text-align: center;

    @media (min-width: ${theme.breakpoints.tabletMin}) {
        & > :last-child {
            margin-left: auto;
        }
    }

    @media (max-width: ${theme.breakpoints.mobileMax}) {
        flex-direction: column;
        gap: 16px;
    }
`;

const StyledProfileImage = styled(ProfileImage)<{ $borderColor?: string }>`
    width: 128px;
    height: 128px;
    border-radius: 9999px;

    ${(props) =>
        props.$borderColor &&
        css`
            box-shadow:
                0 0 0 4px ${props.$borderColor},
                0 0 10px 6px ${props.$borderColor}7F;
        `}
`;

const StyledUsername = styled.span<{ $color: string }>`
    color: ${(props) => props.$color};
    text-shadow: 0 0 4px ${(props) => props.$color}7F;
`;

const StyledProfileImageBackground = styled(ProfileImage)`
    position: absolute;
    left: 0;
    right: 0;
    width: 100%;
    height: 128px;
    object-fit: cover;
    opacity: 0.15;
    filter: blur(32px);
    transform: translateY(-64px);
`;

const StyledRoles = styled.div`
    display: flex;
    align-items: baseline;
    gap: 8px;

    @media (max-width: ${theme.breakpoints.mobileMax}) {
        justify-content: center;
    }
`;

const StyledRoleBadge = styled.span<{ $color: string }>`
    display: inline-block;
    padding: 2px 4px;
    border-radius: 4px;

    background-color: ${(props) => props.$color || "#FFFFFF"}3F;
    color: ${(props) => props.$color};

    font-size: 0.8rem;
    font-weight: bold;
    text-transform: uppercase;
    letter-spacing: 1px;
`;

export const PROFILE_PAGE_ME = graphql(`
    fragment ProfilePageMe on Me {
        ...ProfileImageUser
        id
        name
        email
        emailVerifiedAt
        createdAt
        roles {
            id
            name
            color
            priority
            default
        }
        playlists(pagination: { first: 3 }, sort: [UPDATED_AT_DESC]) {
            nodes {
                ...PlaylistSummaryCardPlaylist
                ...PlaylistEditDialogPlaylist
                ...PlaylistRemoveDialogPlaylist
                id
            }
        }
        watchHistory(pagination: { first: 30 }, sort: [ID_DESC]) {
            nodes {
                ...WatchHistoryThemesWatchHistory
            }
        }
    }
`);

export const PROFILE_PAGE = graphql(`
    query ProfilePage {
        me {
            ...ProfilePageMe
        }
    }
`);

interface ProfilePageProps extends SharedPageProps {
    me: FragmentType<typeof PROFILE_PAGE_ME> | null;
}

export default function ProfilePage({ me: meFragment }: ProfilePageProps) {
    const { permissions } = useAuth();
    const { data } = useQuery(PROFILE_PAGE);

    const me = getFragmentData(PROFILE_PAGE_ME, data ? data?.me : meFragment);

    const [clearHistory] = useMutation(
        graphql(`
            mutation ClearWatchHistory {
                clearWatchHistory
            }
        `),
        {
            refetchQueries: [PROFILE_PAGE],
        },
    );

    const [showAnnouncements, setShowAnnouncements] = useSetting(ShowAnnouncements);
    const [featuredThemePreview, setFeaturedThemePreview] = useSetting(FeaturedThemePreview);
    const [colorTheme, setColorTheme] = useSetting(ColorTheme);

    const roles = (me?.roles ?? []).filter((role) => !role.default).sort((a, b) => b.priority - a.priority);
    const highlightColor = roles[0]?.color ?? "";

    const [currentTime, setCurrentTime] = useState<number>(() => Date.now());

    // eslint-disable-next-line react-hooks/set-state-in-effect
    useEffect(() => setCurrentTime(Date.now()), []);

    const isNewUser = !!me?.createdAt && (currentTime - Date.parse(me.createdAt)) / (1000 * 60 * 60 * 24) < 1;

    return (
        <>
            <SEO title="My Profile" />
            {me ? (
                <>
                    <StyledProfileImageBackground user={me} />
                    <StyledHeaderTop>
                        <StyledProfileImage user={me} size={128} $borderColor={highlightColor} />
                        <Column>
                            <Text variant="h1">
                                Welcome {isNewUser ? "on AnimeThemes" : "back"},{" "}
                                <StyledUsername $color={highlightColor}>{me.name}</StyledUsername>!
                            </Text>
                            <StyledRoles>
                                {roles.map((role) => (
                                    <StyledRoleBadge key={role.name} $color={role.color ?? ""}>
                                        {role.name}
                                    </StyledRoleBadge>
                                ))}
                            </StyledRoles>
                        </Column>
                        <LogoutButton />
                    </StyledHeaderTop>
                    {permissions?.isModerator && (
                        <Row style={{ "--justify-content": "flex-end" }}>
                            <Button asChild variant="primary">
                                <Link href="/submissions">Review submissions</Link>
                            </Button>
                        </Row>
                    )}
                    {!me.emailVerifiedAt ? (
                        <Card $color="text-warning">
                            <Column style={{ "--gap": "8px" }}>
                                <Text color="text-warning" weight="bold">
                                    <Icon icon={faCircleExclamation} /> Your email address is not verified!
                                </Text>
                                <Text>
                                    You haven&apos;t verified your email address, yet. Please do so to unlock all
                                    features.
                                </Text>
                                <Text>
                                    No email received? <ResendVerificationEmailLink />
                                </Text>
                            </Column>
                        </Card>
                    ) : null}
                </>
            ) : (
                <Text variant="h1">My Profile</Text>
            )}
            {!me ? (
                <Card>
                    <Column style={{ "--gap": "16px" }}>
                        <Text>
                            Share your favorite anime themes with others and more. Create your AnimeThemes account
                            today!
                        </Text>
                        <Row $wrap style={{ "--gap": "16px" }}>
                            <LoginDialog />
                            <RegisterDialog />
                        </Row>
                    </Column>
                </Card>
            ) : null}
            <StyledProfileGrid>
                <Column style={{ "--gap": "48px" }}>
                    {me ? (
                        <Column style={{ "--gap": "24px" }}>
                            <StyledHeader>
                                <Text variant="h2">Playlists</Text>
                                <PlaylistAddDialog />
                            </StyledHeader>
                            <Column style={{ "--gap": "16px" }}>
                                <SummaryCard>
                                    <Link href={`/user/${encodeURIComponent(me.name)}/favorites`}>
                                        <SummaryCard.IconCover icon={faHeart} />
                                    </Link>
                                    <SummaryCard.Body>
                                        <SummaryCard.Title>
                                            <Text
                                                as={Link}
                                                href={`/user/${encodeURIComponent(me.name)}/favorites`}
                                                link
                                            >
                                                Your Favorites
                                            </Text>
                                        </SummaryCard.Title>
                                        <SummaryCard.Description>Auto-generated playlist</SummaryCard.Description>
                                    </SummaryCard.Body>
                                </SummaryCard>
                                {me.playlists.nodes.length
                                    ? me.playlists.nodes.map((playlist) => (
                                          <PlaylistSummaryCard
                                              key={playlist.id}
                                              playlist={playlist}
                                              menu={
                                                  <Menu modal={false}>
                                                      <MenuTrigger asChild>
                                                          <Button variant="silent" isCircle>
                                                              <Icon icon={faEllipsisVertical} />
                                                          </Button>
                                                      </MenuTrigger>
                                                      <MenuContent>
                                                          <PlaylistEditDialog
                                                              playlist={playlist}
                                                              trigger={
                                                                  <MenuItem
                                                                      onSelect={(event) => event.preventDefault()}
                                                                  >
                                                                      <Icon icon={faPen} />
                                                                      <Text>Edit Playlist</Text>
                                                                  </MenuItem>
                                                              }
                                                          />
                                                          <PlaylistRemoveDialog
                                                              playlist={playlist}
                                                              trigger={
                                                                  <MenuItem
                                                                      onSelect={(event) => event.preventDefault()}
                                                                  >
                                                                      <Icon icon={faTrash} />
                                                                      <Text>Delete Playlist</Text>
                                                                  </MenuItem>
                                                              }
                                                          />
                                                      </MenuContent>
                                                  </Menu>
                                              }
                                          />
                                      ))
                                    : null}
                                <ViewAllLink
                                    href={`/user/${encodeURIComponent(me.name)}/playlists`}
                                    title="View all playlists"
                                />
                            </Column>
                        </Column>
                    ) : null}
                    {me ? (
                        <Column style={{ "--gap": "24px" }}>
                            <Text variant="h2">Account Settings</Text>
                            <Column style={{ "--gap": "16px" }}>
                                <UserInformationDialog />
                                <PasswordChangeDialog />
                            </Column>
                        </Column>
                    ) : null}
                    <Column style={{ "--gap": "24px" }}>
                        <Text variant="h2">Page Settings</Text>
                        <SearchFilterGroup>
                            <SearchFilter>
                                <Text>Color Theme</Text>
                                <Listbox value={colorTheme} onValueChange={setColorTheme}>
                                    <ListboxOption value={ColorTheme.SYSTEM}>System</ListboxOption>
                                    <ListboxOption value={ColorTheme.DARK}>Dark</ListboxOption>
                                    <ListboxOption value={ColorTheme.LIGHT}>Light</ListboxOption>
                                </Listbox>
                            </SearchFilter>
                            <SearchFilter>
                                <Text>Show Announcements</Text>
                                <Listbox value={showAnnouncements} onValueChange={setShowAnnouncements}>
                                    <ListboxOption value={ShowAnnouncements.ENABLED}>Enabled</ListboxOption>
                                    <ListboxOption value={ShowAnnouncements.DISABLED}>Disabled</ListboxOption>
                                </Listbox>
                            </SearchFilter>
                            <SearchFilter>
                                <Text>Featured Theme Preview</Text>
                                <Listbox value={featuredThemePreview} onValueChange={setFeaturedThemePreview}>
                                    <ListboxOption value={FeaturedThemePreview.VIDEO}>Video</ListboxOption>
                                    <ListboxOption value={FeaturedThemePreview.COVER}>Cover</ListboxOption>
                                    <ListboxOption value={FeaturedThemePreview.DISABLED}>Disabled</ListboxOption>
                                </Listbox>
                            </SearchFilter>
                        </SearchFilterGroup>
                    </Column>
                </Column>
                <Column style={{ "--gap": "24px" }}>
                    <StyledHeader>
                        <Text variant="h2">Recently Watched</Text>
                        {me ? (
                            <IconTextButton icon={faTrash} collapsible onClick={() => clearHistory()}>
                                Clear
                            </IconTextButton>
                        ) : null}
                    </StyledHeader>
                    {me ? (
                        <Column style={{ "--gap": "16px" }}>
                            <WatchHistoryThemes history={me.watchHistory.nodes} />
                        </Column>
                    ) : (
                        <Text>Log in to see your watch history.</Text>
                    )}
                </Column>
            </StyledProfileGrid>
            {me ? <ProfileSubmissions username={me.name} /> : null}
        </>
    );
}

export const WATCH_HISTORY_THEMES_WATCH_HISTORY = graphql(`
    fragment WatchHistoryThemesWatchHistory on WatchHistory {
        entry {
            id
            ...VideoSummaryCardEntry
            theme {
                ...VideoSummaryCardTheme
            }
        }
        video {
            id
            ...VideoSummaryCardVideo
        }
    }
`);

interface WatchHistoryThemesProps {
    history: Array<FragmentType<typeof WATCH_HISTORY_THEMES_WATCH_HISTORY>>;
}

const WatchHistoryThemes = memo(function WatchHistoryThemes({ history: historyFragment }: WatchHistoryThemesProps) {
    const history = getFragmentData(WATCH_HISTORY_THEMES_WATCH_HISTORY, historyFragment);

    return (
        <>
            {[...history].reverse().map(({ entry: entry, video }) => (
                <VideoSummaryCard key={`${entry.id}-${video.id}`} theme={entry.theme} entry={entry} video={video} />
            ))}
        </>
    );
});

function LogoutButton() {
    const { logout } = useAuth();

    const [isBusy, setBusy] = useState(false);

    function performLogout() {
        setBusy(true);

        logout().finally(() => setBusy(false));
    }

    return (
        <IconTextButton icon={faRightFromBracket} onClick={performLogout}>
            <Busy isBusy={isBusy}>Logout</Busy>
        </IconTextButton>
    );
}

function ResendVerificationEmailLink() {
    const { resendEmailVerification } = useAuth();

    const [isBusy, setBusy] = useState(false);
    const [isSuccess, setSuccess] = useState(false);
    const [error, setError] = useState("");

    async function submit() {
        setBusy(true);
        setError("");

        try {
            const result = await resendEmailVerification();

            if (!result.ok) {
                setError(result.error);
            }
        } finally {
            setBusy(false);
        }

        setSuccess(true);
    }

    if (error) {
        return <Text color="text-warning">{error}</Text>;
    }

    if (isSuccess) {
        return <Text>Verification email was sent.</Text>;
    }

    return (
        <Text link onClick={submit}>
            <Busy isBusy={isBusy}>Click here to send a new verification email.</Busy>
        </Text>
    );
}

export const getServerSideProps: GetServerSideProps<ProfilePageProps> = async ({ req }) => {
    const client = createApolloClient(req);

    const { data } = await client.query({
        query: PROFILE_PAGE,
    });

    return {
        props: {
            ...getSharedPageProps(),
            me: data.me,
        },
    };
};
