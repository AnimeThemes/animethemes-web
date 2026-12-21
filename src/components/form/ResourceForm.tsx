import { FormField, FormGrid } from "@/components/form/FormFields";
import { Input } from "@/components/form/Input";
import { NumberInput } from "@/components/form/NumberInput";
import { Listbox, ListboxOption } from "@/components/listbox/Listbox";
import { Text } from "@/components/text/Text";
import { type FragmentType, getFragmentData, graphql } from "@/graphql/generated";
import type { ResourceSite } from "@/graphql/generated/graphql";
import { detectResourceLink } from "@/utils/resourceLink";

export const RESOURCE_FORM_RESOURCE = graphql(`
    fragment ResourceFormResource on ExternalResource {
        id
        site
        link
        externalId
        as
    }
`);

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
            <FormField>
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
            <FormField>
                <Text>Link</Text>
                <Input value={value.link ?? ""} onChange={changeLink} />
            </FormField>
            <FormField>
                <Text>External ID</Text>
                <NumberInput
                    value={value.external_id}
                    onChange={(external_id) => setValue({ ...value, external_id, dirty: true })}
                    inputProps={{ step: 1 }}
                />
            </FormField>
            <FormField>
                <Text>As</Text>
                <Input value={value.as ?? ""} onChange={(alias) => setValue({ ...value, as: alias, dirty: true })} />
            </FormField>
        </FormGrid>
    );
}

export function toResourceFormFields(
    resources: Array<FragmentType<typeof RESOURCE_FORM_RESOURCE>>,
): Array<ResourceFormFields> {
    return getFragmentData(RESOURCE_FORM_RESOURCE, resources).map((resource) => {
        const fields = {
            as: resource.as,
            link: resource.link,
            site: resource.site,
            external_id: resource.externalId,
        };

        return { ...fields, id: String(resource.id), publishedId: resource.id, original: fields };
    });
}
