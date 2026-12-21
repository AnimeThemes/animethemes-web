import { useState } from "react";
import { useRouter } from "next/router";

import type { TypedDocumentNode } from "@apollo/client";
import { useApolloClient } from "@apollo/client/react";
import { faTrash } from "@fortawesome/free-solid-svg-icons";

import { Column, Row } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { Icon } from "@/components/icon/Icon";
import { EntityModal } from "@/components/modal/EntityModal";
import { Text } from "@/components/text/Text";
import { Busy } from "@/components/utils/Busy";
import { graphql } from "@/graphql/generated";
import useAuth from "@/hooks/useAuth";

const deleteMutations = {
    anime: graphql(`
        mutation DeleteAnime($id: Int!) {
            deleteAnime(id: $id)
        }
    `),
    artist: graphql(`
        mutation DeleteArtist($id: Int!) {
            deleteArtist(id: $id)
        }
    `),
    series: graphql(`
        mutation DeleteSeries($id: Int!) {
            deleteSeries(id: $id)
        }
    `),
    studio: graphql(`
        mutation DeleteStudio($id: Int!) {
            deleteStudio(id: $id)
        }
    `),
};

export type DeletableContent = keyof typeof deleteMutations;

interface DeleteContentButtonProps {
    kind: DeletableContent;
    id: number;
    title: string;
    disabled?: boolean;
    onDeleted?: () => void;
}

export function DeleteContentButton({ kind, id, title, disabled = false, onDeleted }: DeleteContentButtonProps) {
    const router = useRouter();
    const client = useApolloClient();
    const { permissions } = useAuth();
    const [confirming, setConfirming] = useState(false);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string>();

    if (!permissions?.canDeleteContent) {
        return null;
    }

    async function confirm() {
        setBusy(true);
        setError(undefined);
        try {
            const mutation: TypedDocumentNode<Record<string, boolean>, { id: number }> = deleteMutations[kind];
            const { data } = await client.mutate({
                mutation,
                variables: { id },
                fetchPolicy: "no-cache",
            });

            if (!data || !Object.values(data).includes(true)) {
                throw new Error(`The server did not delete the ${kind}.`);
            }

            setConfirming(false);
            onDeleted?.();
            await router.push("/");
        } catch (error) {
            setError(error instanceof Error ? error.message : `Unable to delete the ${kind}.`);
        } finally {
            setBusy(false);
        }
    }

    return (
        <>
            <Button type="button" variant="warning" disabled={disabled} onClick={() => setConfirming(true)}>
                <Icon icon={faTrash} />
                Delete
            </Button>
            {confirming && (
                <EntityModal title={`Delete ${kind}`} onClose={() => !busy && setConfirming(false)} width={440}>
                    <Column style={{ "--gap": "24px" }}>
                        <Text>Delete {title}? This cannot be undone.</Text>
                        {error && (
                            <Text role="alert" color="text-warning">
                                {error}
                            </Text>
                        )}
                        <Row style={{ "--justify-content": "flex-end", "--gap": "8px" }}>
                            <Button type="button" variant="silent" disabled={busy} onClick={() => setConfirming(false)}>
                                Cancel
                            </Button>
                            <Button type="button" variant="warning" disabled={busy} onClick={() => void confirm()}>
                                <Busy isBusy={busy}>Delete</Busy>
                            </Button>
                        </Row>
                    </Column>
                </EntityModal>
            )}
        </>
    );
}
