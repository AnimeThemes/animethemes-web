import { useState } from "react";

import { useMutation } from "@apollo/client/react";
import { faFilm, faTrash, faXmark } from "@fortawesome/free-solid-svg-icons";

import { Row } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { ConfirmIconButton } from "@/components/button/ConfirmIconButton";
import { MoveFileButton } from "@/components/button/MoveFileButton";
import { MediaCard } from "@/components/card/MediaCard";
import type { EntryVideo } from "@/components/dialog/EntryMediaDialog";
import { BackfillAudioForm } from "@/components/form/BackfillAudioForm";
import { type VideoAttributes, VideoAttributesForm } from "@/components/form/VideoFields";
import { VideoMediaUploadForm } from "@/components/form/VideoMediaUploadForm";
import { Icon } from "@/components/icon/Icon";
import { TabPanels } from "@/components/switcher/TabPanels";
import { Text } from "@/components/text/Text";
import { Toast } from "@/components/toast/Toast";
import { Busy } from "@/components/utils/Busy";
import { useToasts } from "@/context/toastContext";
import { graphql } from "@/graphql/generated";
import type { UpdateVideoInput } from "@/graphql/generated/graphql";
import { getErrorMessage } from "@/utils/errorHandling";
const UPDATE_VIDEO_MUTATION = graphql(`
    mutation UpdateVideo($id: Int!, $input: UpdateVideoInput!) {
        updateVideo(id: $id, input: $input) {
            id
        }
    }
`);

const DELETE_VIDEO_MUTATION = graphql(`
    mutation DeleteVideo($id: Int!) {
        deleteVideo(id: $id)
    }
`);

const MOVE_VIDEO_MUTATION = graphql(`
    mutation MoveVideo($id: Int!, $input: MoveVideoInput!) {
        moveVideo(id: $id, input: $input) {
            id
        }
    }
`);

const DELETE_ENTRY_VIDEO_MUTATION = graphql(`
    mutation DeleteEntryVideo($id: Int!) {
        deleteEntryVideo(id: $id)
    }
`);

const MOVE_AUDIO_MUTATION = graphql(`
    mutation MoveAudio($id: Int!, $input: MoveAudioInput!) {
        moveAudio(id: $id, input: $input) {
            id
        }
    }
`);

const MOVE_SCRIPT_MUTATION = graphql(`
    mutation MoveScript($id: Int!, $input: MoveScriptInput!) {
        moveScript(id: $id, input: $input) {
            id
        }
    }
`);

const DELETE_AUDIO_MUTATION = graphql(`
    mutation DeleteAudio($id: Int!) {
        deleteAudio(id: $id)
    }
`);

const DELETE_SCRIPT_MUTATION = graphql(`
    mutation DeleteScript($id: Int!) {
        deleteScript(id: $id)
    }
`);

export function toAttributes(video: EntryVideo): VideoAttributes {
    return {
        nc: video.nc,
        subbed: video.subbed,
        lyrics: video.lyrics,
        uncen: video.uncen,
        overlap: video.overlap,
        source: video.source ?? null,
    };
}

const VIDEO_TABS = [
    { key: "video", label: "Video" },
    { key: "audio", label: "Audio" },
    { key: "script", label: "Script" },
] as const;

export function VideoEditor({
    pivotId,
    video,
    onChanged,
}: {
    pivotId: number;
    video: EntryVideo;
    onChanged: () => Promise<unknown>;
}) {
    const [deleteVideo] = useMutation(DELETE_VIDEO_MUTATION);
    const [moveVideo] = useMutation(MOVE_VIDEO_MUTATION);
    const [deleteEntryVideo] = useMutation(DELETE_ENTRY_VIDEO_MUTATION);
    const [deleteAudio] = useMutation(DELETE_AUDIO_MUTATION);
    const [moveAudio] = useMutation(MOVE_AUDIO_MUTATION);
    const [deleteScript] = useMutation(DELETE_SCRIPT_MUTATION);
    const [moveScript] = useMutation(MOVE_SCRIPT_MUTATION);
    const [updateVideo] = useMutation(UPDATE_VIDEO_MUTATION);
    const [fields, setFields] = useState(() => toAttributes(video));
    const { dispatchToast } = useToasts();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string>();
    const original = toAttributes(video);
    const changed = (Object.keys(fields) as Array<keyof VideoAttributes>).filter(
        (key) => fields[key] !== original[key],
    );
    const { audio, videoscript } = video;

    function notify(message: string) {
        dispatchToast(`video-${video.id}`, <Toast>{message}</Toast>);
    }

    async function run(action: () => Promise<unknown>, success: string) {
        setError(undefined);
        try {
            await action();
            notify(success);
            await onChanged();
        } catch (error) {
            setError(getErrorMessage(error, "The server rejected the change."));
        }
    }

    async function save() {
        if (busy || !changed.length) return;

        setBusy(true);
        setError(undefined);
        try {
            await updateVideo({
                variables: {
                    id: video.id,
                    input: Object.fromEntries(changed.map((key) => [key, fields[key]])) as UpdateVideoInput,
                },
            });
            notify(`${video.basename} saved.`);
            await onChanged();
        } catch (error) {
            setError(getErrorMessage(error, "Unable to save the video."));
        } finally {
            setBusy(false);
        }
    }

    const status = (
        <>
            {error && (
                <Text role="alert" color="text-warning">
                    {error}
                </Text>
            )}
        </>
    );

    return (
        <MediaCard>
            <Row style={{ "--align-items": "center", "--justify-content": "space-between", "--gap": "8px" }}>
                <Row $wrap style={{ "--align-items": "center", "--gap": "8px" }}>
                    <Icon icon={faFilm} />
                    <Text weight="bold" wrapAnywhere>
                        {video.basename}
                    </Text>
                    {video.tags && <Text color="text-muted">{video.tags}</Text>}
                    {video.resolution && <Text color="text-muted">{video.resolution}p</Text>}
                </Row>
                <Row style={{ "--align-items": "center", "--gap": "4px", flexShrink: 0 }}>
                    <MoveFileButton
                        title="Move or rename video"
                        path={video.path}
                        extension=".webm"
                        onMove={async (path) => {
                            await moveVideo({ variables: { id: video.id, input: { path } } });
                            notify("Video moved.");
                            await onChanged();
                        }}
                    />
                    <ConfirmIconButton
                        icon={faXmark}
                        title="Detach from entry"
                        question="Detach this video from the entry? The video is kept."
                        confirmLabel="Detach"
                        onConfirm={() =>
                            run(() => deleteEntryVideo({ variables: { id: pivotId } }), `${video.basename} detached.`)
                        }
                    />
                    <ConfirmIconButton
                        icon={faTrash}
                        title="Delete video"
                        question={`Delete ${video.basename} and its script? The files are removed from storage.`}
                        confirmLabel="Delete video"
                        onConfirm={() =>
                            run(() => deleteVideo({ variables: { id: video.id } }), `${video.basename} deleted.`)
                        }
                    />
                </Row>
            </Row>
            {status}
            <TabPanels
                tabs={VIDEO_TABS}
                panels={{
                    video: (
                        <>
                            <VideoAttributesForm
                                value={fields}
                                onChange={(changes) => setFields((previous) => ({ ...previous, ...changes }))}
                            />
                            <Row style={{ "--justify-content": "flex-end", "--gap": "8px" }}>
                                {changed.length > 0 && (
                                    <Button type="button" variant="silent" onClick={() => setFields(original)}>
                                        Reset
                                    </Button>
                                )}
                                <Button
                                    type="button"
                                    variant="primary"
                                    disabled={busy || !changed.length}
                                    onClick={() => void save()}
                                >
                                    <Busy isBusy={busy}>Save video</Busy>
                                </Button>
                            </Row>
                        </>
                    ),
                    audio: (
                        <>
                            <Row
                                style={{
                                    "--align-items": "center",
                                    "--justify-content": "space-between",
                                    "--gap": "8px",
                                }}
                            >
                                <Text variant="small" color="text-muted" wrapAnywhere>
                                    {audio?.basename ?? "This video has no audio."}
                                </Text>
                                {audio && (
                                    <Row style={{ "--align-items": "center", "--gap": "4px", flexShrink: 0 }}>
                                        <MoveFileButton
                                            title="Move or rename audio"
                                            path={audio.path}
                                            extension=".ogg"
                                            onMove={async (path) => {
                                                await moveAudio({ variables: { id: audio.id, input: { path } } });
                                                notify("Audio moved.");
                                                await onChanged();
                                            }}
                                        />
                                        <ConfirmIconButton
                                            icon={faTrash}
                                            title="Delete audio"
                                            question={`Delete ${audio.basename}? The file is removed from storage.`}
                                            confirmLabel="Delete audio"
                                            onConfirm={() =>
                                                run(
                                                    () => deleteAudio({ variables: { id: audio.id } }),
                                                    "Audio deleted.",
                                                )
                                            }
                                        />
                                    </Row>
                                )}
                            </Row>
                            <VideoMediaUploadForm videoId={video.id} kind="audio" onUploaded={onChanged} />
                            <BackfillAudioForm videoId={video.id} />
                        </>
                    ),
                    script: (
                        <>
                            <Row
                                style={{
                                    "--align-items": "center",
                                    "--justify-content": "space-between",
                                    "--gap": "8px",
                                }}
                            >
                                <Text variant="small" color="text-muted" wrapAnywhere>
                                    {videoscript?.path ?? "This video has no script."}
                                </Text>
                                {videoscript && (
                                    <Row style={{ "--align-items": "center", "--gap": "4px", flexShrink: 0 }}>
                                        <MoveFileButton
                                            title="Move or rename script"
                                            path={videoscript.path}
                                            extension=".txt"
                                            onMove={async (path) => {
                                                await moveScript({
                                                    variables: { id: videoscript.id, input: { path } },
                                                });
                                                notify("Script moved.");
                                                await onChanged();
                                            }}
                                        />
                                        <ConfirmIconButton
                                            icon={faTrash}
                                            title="Delete script"
                                            question={`Delete ${videoscript.path}? The file is removed from storage.`}
                                            confirmLabel="Delete script"
                                            onConfirm={() =>
                                                run(
                                                    () => deleteScript({ variables: { id: videoscript.id } }),
                                                    "Script deleted.",
                                                )
                                            }
                                        />
                                    </Row>
                                )}
                            </Row>
                            <VideoMediaUploadForm videoId={video.id} kind="script" onUploaded={onChanged} />
                        </>
                    ),
                }}
            />
        </MediaCard>
    );
}
