import { useState } from "react";

import { useMutation } from "@apollo/client/react";

import { Column, Row } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { BackfillOptionsFields, initialBackfillOptions, ToggleRow } from "@/components/form/VideoFields";
import { Text } from "@/components/text/Text";
import { Toast } from "@/components/toast/Toast";
import { Busy } from "@/components/utils/Busy";
import { useToasts } from "@/context/toastContext";
import { graphql } from "@/graphql/generated";
import { getErrorMessage } from "@/utils/errorHandling";

const BACKFILL_AUDIO_MUTATION = graphql(`
    mutation BackfillAudio($input: BackfillAudioInput!) {
        backfillAudio(input: $input)
    }
`);

export function BackfillAudioForm({ videoId }: { videoId: number }) {
    const { dispatchToast } = useToasts();
    const [backfillAudio] = useMutation(BACKFILL_AUDIO_MUTATION);
    const [options, setOptions] = useState(initialBackfillOptions);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string>();

    async function run() {
        setBusy(true);
        setError(undefined);
        try {
            await backfillAudio({ variables: { input: { videoId, ...options } } });
            dispatchToast(
                `backfill-audio-${videoId}`,
                <Toast>Backfill queued. Reopen this dialog after the queue finishes to see the audio.</Toast>,
            );
        } catch (error) {
            setError(getErrorMessage(error, "Unable to queue the backfill."));
        } finally {
            setBusy(false);
        }
    }

    return (
        <Column style={{ "--gap": "8px" }}>
            <Text weight="bold">Backfill audio</Text>
            <ToggleRow>
                <BackfillOptionsFields
                    value={options}
                    onChange={(changes) => setOptions((previous) => ({ ...previous, ...changes }))}
                />
            </ToggleRow>
            <Row style={{ "--justify-content": "flex-end" }}>
                <Button type="button" disabled={busy} onClick={() => void run()}>
                    <Busy isBusy={busy}>Run backfill</Busy>
                </Button>
            </Row>
            {error && (
                <Text role="alert" color="text-warning">
                    {error}
                </Text>
            )}
        </Column>
    );
}
