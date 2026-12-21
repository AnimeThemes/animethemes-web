import type { ResourceSite } from "@/graphql/generated/graphql";

const siteDomains: Array<[ResourceSite, string]> = [
    ["X", "x.com"],
    ["ANIDB", "anidb.net"],
    ["ANILIST", "anilist.co"],
    ["ANIME_PLANET", "www.anime-planet.com"],
    ["ANN", "www.animenewsnetwork.com"],
    ["KITSU", "kitsu.app"],
    ["LIVECHART", "www.livechart.me"],
    ["MAL", "myanimelist.net"],
    ["WIKI", "wikipedia.org"],
    ["SPOTIFY", "open.spotify.com"],
    ["YOUTUBE_MUSIC", "music.youtube.com"],
    ["YOUTUBE", "www.youtube.com"],
    ["APPLE_MUSIC", "music.apple.com"],
    ["AMAZON_MUSIC", "music.amazon.co.jp"],
    ["CRUNCHYROLL", "www.crunchyroll.com"],
    ["HIDIVE", "www.hidive.com"],
    ["NETFLIX", "www.netflix.com"],
    ["DISNEY_PLUS", "www.disneyplus.com"],
    ["HULU", "www.hulu.com"],
    ["AMAZON_PRIME_VIDEO", "www.primevideo.com"],
];

const numericIdSites = new Set<ResourceSite>(["ANIDB", "ANILIST", "ANN", "MAL", "NETFLIX", "LIVECHART", "APPLE_MUSIC"]);

export interface DetectedResourceLink {
    site: ResourceSite;
    externalId: number | null;
}

export function detectResourceLink(link: string): DetectedResourceLink | null {
    let url: URL;

    try {
        url = new URL(link.trim());
    } catch {
        return null;
    }

    if (url.protocol !== "http:" && url.protocol !== "https:") {
        return null;
    }

    const host = url.hostname.toLowerCase();
    const site =
        siteDomains.find(([, domain]) => host === domain)?.[0] ??
        (host.endsWith(".wikipedia.org") ? "WIKI" : "OFFICIAL_SITE");

    return { site, externalId: detectExternalId(site, url) };
}

function detectExternalId(site: ResourceSite, url: URL): number | null {
    let match: RegExpMatchArray | null = null;

    if (numericIdSites.has(site)) {
        match = url.href.match(/\d+/);
    } else if (site === "KITSU") {
        match = url.pathname.match(/^\/anime\/(\d+)\/?$/);
    }

    const value = match?.[1] ?? match?.[0];
    const id = value ? Number(value) : NaN;

    return Number.isSafeInteger(id) ? id : null;
}
