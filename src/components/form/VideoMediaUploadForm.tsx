import { useState } from "react";

import { Column, Row } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { FilePicker, MAX_AUDIO_SIZE, MAX_SCRIPT_SIZE } from "@/components/form/VideoFields";
import { Text } from "@/components/text/Text";
import { Toast } from "@/components/toast/Toast";
import { Busy } from "@/components/utils/Busy";
import { useToasts } from "@/context/toastContext";
import { uploadAudio, uploadScript } from "@/lib/client/media";
import { getErrorMessage } from "@/utils/errorHandling";

export function VideoMediaUploadForm({
    videoId,
    kind,
    onUploaded,
}: {
    videoId: number;
    kind: "audio" | "script";
    onUploaded: () => Promise<unknown>;
}) {
    const { dispatchToast } = useToasts();
    const [file, setFile] = useState<File | null>(null);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string>();

    const isAudio = kind === "audio";

    async function upload() {
        if (!file || busy) return;

        const extension = isAudio ? ".ogg" : ".txt";
        const maxSize = isAudio ? MAX_AUDIO_SIZE : MAX_SCRIPT_SIZE;

        if (!file.name.toLowerCase().endsWith(extension) || file.size > maxSize) {
            setError(
                isAudio ? "The audio must be an Ogg file up to 100 MB." : "The script must be a text file up to 2 MB.",
            );
            return;
        }

        setBusy(true);
        setError(undefined);
        try {
            if (isAudio) {
                await uploadAudio(videoId, file);
            } else {
                await uploadScript(videoId, file);
            }
            setFile(null);
            dispatchToast(`video-${videoId}-${kind}`, <Toast>{isAudio ? "Audio" : "Script"} uploaded.</Toast>);
            await onUploaded();
        } catch (error) {
            setError(getErrorMessage(error, `Unable to upload the ${kind}.`));
        } finally {
            setBusy(false);
        }
    }

    return (
        <Column style={{ "--gap": "8px" }}>
            <FilePicker
                label={isAudio ? "Upload audio (Ogg)" : "Upload script"}
                accept={isAudio ? ".ogg,audio/ogg" : ".txt,text/plain"}
                file={file}
                onChange={setFile}
            />
            {file && (
                <Row style={{ "--justify-content": "flex-end" }}>
                    <Button type="button" disabled={busy} onClick={() => void upload()}>
                        <Busy isBusy={busy}>{isAudio ? "Upload audio" : "Upload script"}</Busy>
                    </Button>
                </Row>
            )}
            {error && (
                <Text role="alert" color="text-warning">
                    {error}
                </Text>
            )}
        </Column>
    );
}
