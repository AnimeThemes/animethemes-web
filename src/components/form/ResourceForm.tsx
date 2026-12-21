import styled from "styled-components";

import { Input } from "@/components/form/Input";
import { NumberInput } from "@/components/form/NumberInput";
import { Listbox, ListboxOption } from "@/components/listbox/Listbox";
import { Text } from "@/components/text/Text";
import type { ResourceSite } from "@/graphql/generated/graphql";
import { detectResourceLink } from "@/utils/resourceLink";

const FormGrid = styled.div<{ $columns?: number }>`
    display: grid;
    grid-template-columns: repeat(${({ $columns = 6 }) => $columns}, minmax(0, 1fr));
    gap: 24px;
    width: 100%;
`;

const FormField = styled.div<{ $span?: number }>`
    display: flex;
    flex-direction: column;
    gap: 8px;
    min-width: 0;
    grid-column: span ${({ $span = 3 }) => $span};
`;

export interface ResourceFormFields {
    id: string;
    publishedId?: number;
    dirty?: boolean;
    original?: Pick<ResourceFormFields, "site" | "link" | "external_id" | "as">;
    site: ResourceSite | null;
    link: string | null;
    external_id: number | null;
    as: string | null;
}

interface ResourceFormProps<T extends ResourceFormFields> {
    value: T;
    setValue: (value: Partial<T>) => void;
    compact?: boolean;
}

export function ResourceForm<T extends ResourceFormFields>({ value, setValue, compact = false }: ResourceFormProps<T>) {
    function changeLink(link: string) {
        const detected = detectResourceLink(link);

        setValue({
            ...value,
            link,
            ...(detected && { site: detected.site, external_id: detected.externalId }),
            dirty: true,
        });
    }

    return (
        <FormGrid $columns={compact ? 2 : 4}>
            <FormField $span={1}>
                <Text>Site</Text>
                <Listbox
                    value={value.site}
                    defaultValue={null}
                    onValueChange={(site) => setValue({ ...value, site: site as ResourceSite | null, dirty: true })}
                    nullable
                    resettable
                >
                    <ListboxOption value={null} hidden>
                        Select
                    </ListboxOption>
                    <ListboxOption value="ANILIST">AniList</ListboxOption>
                    <ListboxOption value="MAL">MyAnimeList</ListboxOption>
                    <ListboxOption value="OFFICIAL_SITE">Official Site</ListboxOption>
                    <ListboxOption value="X">X</ListboxOption>
                    <ListboxOption value="ANIDB">AniDB</ListboxOption>
                    <ListboxOption value="SPOTIFY">Spotify</ListboxOption>
                    <ListboxOption value="YOUTUBE_MUSIC">YouTube Music</ListboxOption>
                    <ListboxOption value="YOUTUBE">YouTube</ListboxOption>
                    <ListboxOption value="APPLE_MUSIC">Apple Music</ListboxOption>
                    <ListboxOption value="AMAZON_MUSIC">Amazon Music</ListboxOption>
                    <ListboxOption value="CRUNCHYROLL">Crunchyroll</ListboxOption>
                    <ListboxOption value="HIDIVE">Hidive</ListboxOption>
                    <ListboxOption value="NETFLIX">Netflix</ListboxOption>
                    <ListboxOption value="DISNEY_PLUS">Disney+</ListboxOption>
                    <ListboxOption value="HULU">Hulu</ListboxOption>
                    <ListboxOption value="AMAZON_PRIME_VIDEO">Amazon Prime Video</ListboxOption>
                    <ListboxOption value="LIVECHART">LiveChart</ListboxOption>
                    <ListboxOption value="ANIME_PLANET">Anime Planet</ListboxOption>
                    <ListboxOption value="ANN">Anime News Network</ListboxOption>
                    <ListboxOption value="KITSU">Kitsu</ListboxOption>
                    <ListboxOption value="WIKI">Wikipedia</ListboxOption>
                </Listbox>
            </FormField>
            <FormField $span={1}>
                <Text>Link</Text>
                <Input value={value.link ?? ""} onChange={changeLink} />
            </FormField>
            <FormField $span={1}>
                <Text>External ID</Text>
                <NumberInput
                    value={value.external_id}
                    onChange={(external_id) => setValue({ ...value, external_id, dirty: true })}
                    inputProps={{ step: 1 }}
                />
            </FormField>
            <FormField $span={1}>
                <Text>As</Text>
                <Input value={value.as ?? ""} onChange={(alias) => setValue({ ...value, as: alias, dirty: true })} />
            </FormField>
        </FormGrid>
    );
}
