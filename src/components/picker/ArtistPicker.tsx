import { useRef } from "react";

import { ArtistSummaryCard } from "@/components/card/ArtistSummaryCard";
import type { EntityCreateModalProps } from "@/components/dialog/EntityCreateModal";
import { type ArtistChoice, toArtistDetails } from "@/components/form/ArtistForm";
import { EntityPicker } from "@/components/picker/EntityPicker";
import { Toast } from "@/components/toast/Toast";
import { useToasts } from "@/context/toastContext";
import { client } from "@/graphql/client";
import { graphql } from "@/graphql/generated";
import { savePublishedArtist, type UpsertProgress } from "@/lib/client/editorUpserts";
import createLocalId from "@/utils/createLocalId";

const ARTIST_DETAILS_QUERY = graphql(`
    query ThemesFormArtist($slug: String!) {
        artist(slug: $slug) {
            id
            ...ArtistFormArtistDetails
        }
    }
`);

async function loadArtistDetails(artist: ArtistChoice): Promise<ArtistChoice> {
    if (artist.id === undefined || artist.synonyms !== undefined) {
        return artist;
    }

    const { data } = await client.query({
        query: ARTIST_DETAILS_QUERY,
        variables: {
            slug: artist.original?.slug ?? artist.slug
        },
        fetchPolicy: "no-cache",
    });

    if (data?.artist?.id !== artist.id) {
        throw new Error("Artist not found.");
    }

    return { ...artist, ...toArtistDetails(data.artist) };
}

interface ArtistPickerProps {
    label: string;
    value: ArtistChoice | null;
    onChange: (value: ArtistChoice | null) => void;
    search: (term: string) => Promise<Array<ArtistChoice>>;
    renderFields: EntityCreateModalProps<ArtistChoice>["renderFields"];
    isModerator: boolean;
    required?: boolean;
    onEdit?: (draft: ArtistChoice, original: ArtistChoice) => Promise<void>;
}

export function ArtistPicker({
    label,
    value,
    onChange,
    search,
    renderFields,
    isModerator,
    required = false,
    onEdit,
}: ArtistPickerProps) {
    const { dispatchToast } = useToasts();
    const progress = useRef<UpsertProgress>(new Map());

    async function saveNew(draft: ArtistChoice) {
        const artist = await savePublishedArtist(draft, progress.current);

        dispatchToast(`artist-${artist.id}`, <Toast>{artist.name.main} saved.</Toast>);

        return artist;
    }

    return (
        <EntityPicker<ArtistChoice>
            label={label}
            required={required}
            value={value}
            onChange={onChange}
            search={search}
            describe={(item) => item.name.main}
            renderCard={(item) => <ArtistSummaryCard artist={item} linkToArtist={item.id !== undefined} />}
            getKey={(item) => item.id ?? item.localId!}
            initialValue={() => ({
                localId: createLocalId(),
                name: { main: "", native: null },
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
            saveNew={isModerator ? saveNew : undefined}
            onEdit={onEdit}
            loadEditDraft={loadArtistDetails}
            editSubmitLabel={isModerator && value?.id !== undefined ? "Save" : "Update draft"}
            renderFields={renderFields}
        />
    );
}
