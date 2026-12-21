import type { Dispatch, SetStateAction } from "react";

import { AnimeForm, type AnimeFormFields } from "@/components/form/AnimeForm";
import { type ArtistChoice, ArtistForm } from "@/components/form/ArtistForm";
import { ArtistMemberForm, type ArtistMemberFormFields } from "@/components/form/ArtistMemberForm";
import { type EntryFields, EntryForm } from "@/components/form/EntryForm";
import { type GroupChoice, GroupForm } from "@/components/form/GroupForm";
import { ResourceForm, type ResourceFormFields } from "@/components/form/ResourceForm";
import { SeriesForm, type SeriesFormFields } from "@/components/form/SeriesForm";
import { SongForm } from "@/components/form/SongForm";
import { SongStaffForm, type SongStaffFormFields } from "@/components/form/SongStaffForm";
import { StudioForm, type StudioFormFields } from "@/components/form/StudioForm";
import { SynonymsForm, type SynonymsFormFields } from "@/components/form/SynonymsForm";
import { type ThemeFields, ThemeForm } from "@/components/form/ThemeForm";
import { ThemeStaffForm, type ThemeStaffFormFields } from "@/components/form/ThemeStaffForm";
import type { ReviewNode, ReviewValues } from "@/utils/reviewTree";

interface ReviewRecordFormProps {
    node: ReviewNode;
    values: ReviewValues;
    onChange: (changes: ReviewValues) => void;
    formId?: string;
}

/**
 * Renders the existing entity form for a review record, translating between the flat
 * `ReviewValues` map (keyed by field path, e.g. "title.romaji") and each form's own shape.
 */
export function ReviewRecordForm({ node, values, onChange, formId }: ReviewRecordFormProps) {
    const string = (path: string) => (typeof values[path] === "string" ? values[path] : null);
    const text = (path: string) => string(path) ?? "";
    const number = (path: string) => (typeof values[path] === "number" ? values[path] : null);

    /** Adapts a `setValue` that receives a value or an updater function. */
    function setter<T>(value: T, toValues: (value: T) => ReviewValues): Dispatch<SetStateAction<T>> {
        return (update) =>
            onChange(toValues(typeof update === "function" ? (update as (previous: T) => T)(value) : update));
    }

    switch (node.kind) {
        case "anime": {
            const value: AnimeFormFields = {
                title: {
                    romaji: text("title.romaji"),
                    english: string("title.english"),
                    native: string("title.native"),
                },
                slug: text("slug"),
                year: number("year"),
                season: string("season") as AnimeFormFields["season"],
                format: string("format") as AnimeFormFields["format"],
                synopsis: string("synopsis"),
            };
            return (
                <AnimeForm
                    value={value}
                    fields={node.visibleFields}
                    setValue={setter(value, (next) => ({
                        "title.romaji": next.title.romaji,
                        "title.english": next.title.english,
                        "title.native": next.title.native,
                        slug: next.slug,
                        year: next.year,
                        season: next.season,
                        format: next.format,
                        synopsis: next.synopsis,
                    }))}
                />
            );
        }
        case "theme": {
            const value = {
                type: string("type") as ThemeFields["type"],
                sequence: number("sequence"),
                slug: text("slug"),
            };
            return <ThemeForm value={value} setValue={(changes) => onChange({ ...value, ...changes })} />;
        }
        case "entry": {
            const value: EntryFields = {
                key: formId ?? node.key,
                version: number("version"),
                episodes: string("episodes"),
                notes: text("notes"),
                nsfw: values.nsfw === true,
                spoiler: values.spoiler === true,
            };
            return (
                <EntryForm
                    value={value}
                    setValue={(changes) => {
                        const next = { ...value, ...changes };
                        onChange({
                            version: next.version,
                            episodes: next.episodes,
                            notes: next.notes,
                            nsfw: next.nsfw,
                            spoiler: next.spoiler,
                        });
                    }}
                />
            );
        }
        case "song":
            return (
                <SongForm
                    title={{ romaji: string("title.romaji"), native: string("title.native") }}
                    onChange={(title) => onChange({ "title.romaji": title.romaji, "title.native": title.native })}
                />
            );
        case "group": {
            const value: GroupChoice = {
                id: node.publishedId,
                name: text("name"),
                slug: text("slug"),
            };
            return (
                <GroupForm value={value} setValue={setter(value, (next) => ({ name: next.name, slug: next.slug }))} />
            );
        }
        case "artist":
        case "member": {
            const value: ArtistChoice = {
                id: node.publishedId,
                name: {
                    main: text("name.main"),
                    native: string("name.native"),
                },
                slug: text("slug"),
                information: string("information"),
            };
            return (
                <ArtistForm
                    value={value}
                    fields={node.visibleFields}
                    withResources={false}
                    withImages={false}
                    setValue={setter(value, (next) => ({
                        "name.main": next.name.main,
                        "name.native": next.name.native,
                        slug: next.slug,
                        information: next.information ?? null,
                    }))}
                />
            );
        }
        case "themeStaff": {
            const value: ThemeStaffFormFields = {
                role: text("role"),
                alias: string("alias"),
                relevance: number("relevance") ?? undefined,
            };
            return (
                <ThemeStaffForm
                    value={value}
                    withRelevance
                    setValue={(changes) => {
                        const next = { ...value, ...changes };
                        onChange({ role: next.role, alias: next.alias, relevance: next.relevance ?? null });
                    }}
                />
            );
        }
        case "artistMember": {
            const value: ArtistMemberFormFields = {
                alias: string("alias"),
                as: string("as"),
                notes: string("notes"),
                relevance: number("relevance") ?? undefined,
            };
            return (
                <ArtistMemberForm
                    value={value}
                    withRelevance
                    setValue={(changes) => {
                        const next = { ...value, ...changes };
                        onChange({
                            alias: next.alias,
                            as: next.as,
                            notes: next.notes,
                            relevance: next.relevance ?? null,
                        });
                    }}
                />
            );
        }
        case "songStaff": {
            const value: SongStaffFormFields = {
                role: text("role"),
                alias: string("alias"),
                as: string("as"),
                memberAlias: string("memberAlias"),
                memberAs: string("memberAs"),
                relevance: number("relevance") ?? undefined,
            };
            return (
                <SongStaffForm
                    value={value}
                    withMemberFields={
                        typeof values.memberId === "number" ||
                        !!node.fields.find((field) => field.path === "memberId")?.pendingDraft
                    }
                    withRelevance
                    setValue={(changes) => {
                        const next = { ...value, ...changes };
                        onChange({
                            role: next.role,
                            alias: next.alias,
                            as: next.as,
                            memberAlias: next.memberAlias ?? null,
                            memberAs: next.memberAs ?? null,
                            relevance: next.relevance ?? null,
                        });
                    }}
                />
            );
        }
        case "series": {
            const value: SeriesFormFields = {
                title: {
                    romaji: text("title.romaji"),
                },
                slug: text("slug"),
            };
            return (
                <SeriesForm
                    value={value}
                    setValue={setter(value, (next) => ({ "title.romaji": next.title.romaji, slug: next.slug }))}
                />
            );
        }
        case "studio": {
            const value: StudioFormFields = {
                name: text("name"),
                slug: text("slug"),
            };
            return (
                <StudioForm value={value} setValue={setter(value, (next) => ({ name: next.name, slug: next.slug }))} />
            );
        }
        case "synonym": {
            const value: SynonymsFormFields = {
                id: node.key,
                publishedId: node.publishedId,
                language: text("language"),
                text: text("text"),
            };
            return (
                <SynonymsForm
                    value={value}
                    setValue={(changes) => {
                        const next = { ...value, ...changes };
                        onChange({ language: next.language, text: next.text });
                    }}
                />
            );
        }
        case "resource": {
            const value: ResourceFormFields = {
                id: node.key,
                publishedId: node.publishedId,
                site: string("site") as ResourceFormFields["site"],
                link: string("link"),
                external_id: number("externalId"),
                as: string("as"),
            };
            return (
                <ResourceForm
                    value={value}
                    compact
                    setValue={(changes) => {
                        const next = { ...value, ...changes };
                        onChange({ site: next.site, link: next.link, externalId: next.external_id, as: next.as });
                    }}
                />
            );
        }
        default:
            return null;
    }
}
