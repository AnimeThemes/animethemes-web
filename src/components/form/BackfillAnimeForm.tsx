import { useState } from "react";

import { useMutation } from "@apollo/client/react";
import { faWandMagicSparkles } from "@fortawesome/free-solid-svg-icons";

import { Column } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { Icon } from "@/components/icon/Icon";
import { Text } from "@/components/text/Text";
import { Toast } from "@/components/toast/Toast";
import { Busy } from "@/components/utils/Busy";
import { useToasts } from "@/context/toastContext";
import { graphql } from "@/graphql/generated";
import { getErrorMessage } from "@/utils/errorHandling";

const BACKFILL_ANIME_MUTATION = graphql(`
    mutation BackfillAnime($id: Int!) {
        backfillAnime(id: $id) {
            resources
            cover
            studios
            warnings
        }
    }
`);

interface BackfillAnimeFormProps {
    animeId: number;
    hasAniList: boolean;
    disabled: boolean;
    busy: boolean;
    onBusyChange: (busy: boolean) => void;
    onSaved: () => Promise<void>;
}

export function BackfillAnimeForm({
    animeId,
    hasAniList,
    disabled,
    busy,
    onBusyChange,
    onSaved,
}: BackfillAnimeFormProps) {
    const [error, setError] = useState<string>();
    const [warnings, setWarnings] = useState<Array<string>>([]);
    const [backfill] = useMutation(BACKFILL_ANIME_MUTATION);
    const { dispatchToast } = useToasts();

    async function run() {
        if (busy || disabled || !hasAniList) {
            return;
        }

        onBusyChange(true);
        setError(undefined);
        setWarnings([]);

        try {
            const { data } = await backfill({ variables: { id: animeId } });

            if (!data?.backfillAnime) throw new Error("The server did not return a backfill result.");

            const { resources, cover, studios, warnings } = data.backfillAnime;

            try {
                await onSaved();
                setWarnings(warnings);
            } catch {
                setWarnings([...warnings, "Backfill finished. Reload the editor to see the saved data."]);
            }

            dispatchToast(
                `backfill-anime-${animeId}`,
                <Toast>
                    {resources || cover || studios
                        ? `Backfill saved ${resources} resources and ${studios} studios.${cover ? " Large cover saved." : ""}`
                        : "Backfill found no missing data to add."}
                </Toast>,
            );
        } catch (error) {
            setError(getErrorMessage(error, "Unable to backfill the anime."));
        } finally {
            onBusyChange(false);
        }
    }

    return (
        <Column style={{ "--gap": "8px" }}>
            <Button
                type="button"
                disabled={disabled || busy || !hasAniList}
                onClick={() => void run()}
                style={{ gap: "8px" }}
            >
                <Icon icon={faWandMagicSparkles} />
                <Busy isBusy={busy}>Backfill</Busy>
            </Button>
            {!hasAniList && <Text color="text-muted">Save an AniList link first.</Text>}
            {warnings.map((warning) => (
                <Text key={warning} role="status" color="text-warning">{warning}</Text>
            ))}
            {error && (
                <Text role="alert" color="text-warning">{error}</Text>
            )}
        </Column>
    );
}
