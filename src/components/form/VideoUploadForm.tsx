import { useState } from "react";

import { Column, Row } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { FormFields } from "@/components/form/FormFields";
import {
    BackfillOptionsFields,
    FilePicker,
    initialVideoFields,
    MAX_SCRIPT_SIZE,
    MAX_VIDEO_SIZE,
    Toggle,
    ToggleRow,
    VideoAttributesForm,
    type VideoFields,
} from "@/components/form/VideoFields";
import { Text } from "@/components/text/Text";
import { Toast } from "@/components/toast/Toast";
import { Busy } from "@/components/utils/Busy";
import { useToasts } from "@/context/toastContext";
import { uploadScript, uploadVideo } from "@/lib/client/media";
import { getErrorMessage } from "@/utils/errorHandling";

export function VideoUploadForm({ entryId, onUploaded }: { entryId: number; onUploaded: () => Promise<unknown> }) {
    const [fields, setFields] = useState(initialVideoFields);
    const [busy, setBusy] = useState(false);
    const { dispatchToast } = useToasts();
    const [error, setError] = useState<string>();

    const update = (changes: Partial<VideoFields>) => setFields((previous) => ({ ...previous, ...changes }));

    async function upload() {
        if (!fields.file || busy) return;

        if (!fields.file.name.toLowerCase().endsWith(".webm") || fields.file.size > MAX_VIDEO_SIZE) {
            setError("The video must be a WebM file up to 200 MB.");
            return;
        }

        if (
            fields.script &&
            (!fields.script.name.toLowerCase().endsWith(".txt") || fields.script.size > MAX_SCRIPT_SIZE)
        ) {
            setError("The script must be a text file up to 2 MB.");
            return;
        }

        setBusy(true);
        setError(undefined);
        try {
            const videoId = await uploadVideo(
                {
                    entryId,
                    nc: fields.nc,
                    subbed: fields.subbed,
                    lyrics: fields.lyrics,
                    uncen: fields.uncen,
                    overlap: fields.overlap,
                    source: fields.source,
                    backfillAudio: fields.backfillAudio,
                    ...(fields.backfillAudio && {
                        deriveSourceVideo: fields.deriveSourceVideo,
                        overwriteAudio: fields.overwriteAudio,
                        replaceRelatedAudio: fields.replaceRelatedAudio,
                    }),
                },
                fields.file,
            );

            if (fields.script) {
                await uploadScript(videoId, fields.script);
            }

            setFields(initialVideoFields);
            dispatchToast(`video-upload-${videoId}`, <Toast>{fields.file.name} uploaded.</Toast>);
            await onUploaded();
        } catch (error) {
            setError(getErrorMessage(error, "Unable to upload the video."));
        } finally {
            setBusy(false);
        }
    }

    return (
        <Column style={{ "--gap": "16px" }}>
            <FormFields>
                <FilePicker
                    label="Video (WebM)"
                    accept=".webm,video/webm"
                    file={fields.file}
                    onChange={(file) => update({ file })}
                />
                <FilePicker
                    label="Script (optional)"
                    accept=".txt,text/plain"
                    file={fields.script}
                    onChange={(script) => update({ script })}
                />
            </FormFields>
            <VideoAttributesForm value={fields} onChange={update} />
            <ToggleRow>
                <Toggle
                    label="Create audio"
                    value={fields.backfillAudio}
                    onChange={(backfillAudio) => update({ backfillAudio })}
                />
                {fields.backfillAudio && <BackfillOptionsFields value={fields} onChange={update} />}
            </ToggleRow>
            <Row style={{ "--justify-content": "flex-end" }}>
                <Button type="button" variant="primary" disabled={!fields.file || busy} onClick={() => void upload()}>
                    <Busy isBusy={busy}>Upload video</Busy>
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
