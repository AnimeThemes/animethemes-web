import { useId, useRef, useState } from "react";
import styled from "styled-components";

import { useApolloClient, useMutation, useQuery } from "@apollo/client/react";
import {
    faFilm,
    faFolderOpen,
    faMagnifyingGlass,
    faPlus,
    faTrash,
    faUpload,
    faXmark,
    type IconDefinition,
} from "@fortawesome/free-solid-svg-icons";

import { Column, Row } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { Card } from "@/components/card/Card";
import { VideoSummaryCard } from "@/components/card/VideoSummaryCard";
import { FormField, FormFields } from "@/components/form/FormFields";
import { Input } from "@/components/form/Input";
import Switch from "@/components/form/Switch";
import { Icon } from "@/components/icon/Icon";
import { Listbox, ListboxOption } from "@/components/listbox/Listbox";
import { EntityModal } from "@/components/modal/EntityModal";
import { TabPanels } from "@/components/switcher/TabPanels";
import { Text } from "@/components/text/Text";
import { Busy } from "@/components/utils/Busy";
import { graphql } from "@/graphql/generated";
import type {
    EntryMediaQuery,
    EntryMediaSearchVideosQuery,
    UpdateVideoInput,
    VideoOverlap,
    VideoSource,
} from "@/graphql/generated/graphql";
import { mutateWithFiles } from "@/graphql/upload";

const MAX_VIDEO_SIZE = 200 * 1024 * 1024;
const MAX_AUDIO_SIZE = 100 * 1024 * 1024;
const MAX_SCRIPT_SIZE = 2 * 1024 * 1024;

const videoOverlaps: Record<VideoOverlap, string> = {
    NONE: "None",
    TRANS: "Transition",
    OVER: "Over",
};

const videoSources: Record<VideoSource, string> = {
    WEB: "WEB",
    RAW: "RAW",
    BD: "BD",
    DVD: "DVD",
    VHS: "VHS",
    LD: "LD",
};

const entryMediaQuery = graphql(`
    query EntryMedia($id: Int!) {
        entry(id: $id) {
            id
            videos {
                edges {
                    id
                    node {
                        id
                        basename
                        path
                        tags
                        resolution
                        nc
                        subbed
                        lyrics
                        uncen
                        overlap
                        source
                        audio {
                            id
                            basename
                            path
                        }
                        videoscript {
                            id
                            path
                        }
                    }
                }
            }
        }
    }
`);

const uploadVideoMutation = graphql(`
    mutation UploadVideo($input: UploadVideoInput!, $file: Upload!) {
        uploadVideo(input: $input, file: $file) {
            id
        }
    }
`);

const updateVideoMutation = graphql(`
    mutation UpdateVideo($id: Int!, $input: UpdateVideoInput!) {
        updateVideo(id: $id, input: $input) {
            id
        }
    }
`);

const deleteVideoMutation = graphql(`
    mutation DeleteVideo($id: Int!) {
        deleteVideo(id: $id)
    }
`);

const moveVideoMutation = graphql(`
    mutation MoveVideo($id: Int!, $input: MoveVideoInput!) {
        moveVideo(id: $id, input: $input) {
            id
        }
    }
`);

const saveEntryVideoMutation = graphql(`
    mutation SaveEntryVideo($input: EntryVideoInput!) {
        saveEntryVideo(input: $input)
    }
`);

const deleteEntryVideoMutation = graphql(`
    mutation DeleteEntryVideo($id: Int!) {
        deleteEntryVideo(id: $id)
    }
`);

const moveAudioMutation = graphql(`
    mutation MoveAudio($id: Int!, $input: MoveAudioInput!) {
        moveAudio(id: $id, input: $input) {
            id
        }
    }
`);

const backfillAudioMutation = graphql(`
    mutation BackfillAudio($input: BackfillAudioInput!) {
        backfillAudio(input: $input)
    }
`);

const moveScriptMutation = graphql(`
    mutation MoveScript($id: Int!, $input: MoveScriptInput!) {
        moveScript(id: $id, input: $input) {
            id
        }
    }
`);

const deleteAudioMutation = graphql(`
    mutation DeleteAudio($id: Int!) {
        deleteAudio(id: $id)
    }
`);

const deleteScriptMutation = graphql(`
    mutation DeleteScript($id: Int!) {
        deleteScript(id: $id)
    }
`);

const searchVideosQuery = graphql(`
    query EntryMediaSearchVideos($search: String!) {
        search(search: $search) {
            videos {
                data {
                    id
                    basename
                    tags
                    ...VideoSummaryCardVideo
                    entries {
                        edges {
                            id
                            node {
                                id
                                ...VideoSummaryCardEntry
                                theme {
                                    ...VideoSummaryCardTheme
                                }
                            }
                        }
                    }
                }
            }
        }
    }
`);

const uploadAudioMutation = graphql(`
    mutation UploadAudio($input: UploadAudioInput!, $file: Upload!) {
        uploadAudio(input: $input, file: $file) {
            id
        }
    }
`);

const uploadScriptMutation = graphql(`
    mutation UploadScript($input: UploadScriptInput!, $file: Upload!) {
        uploadScript(input: $input, file: $file) {
            id
        }
    }
`);

type EntryVideo = NonNullable<EntryMediaQuery["entry"]>["videos"]["edges"][number]["node"];

const ToggleRow = styled.div`
    display: flex;
    flex-wrap: wrap;
    gap: 16px 32px;
`;

const HiddenInput = styled.input`
    display: none;
`;

function errorMessage(error: unknown, fallback: string) {
    return error instanceof Error ? error.message : fallback;
}

function FilePicker({
    label,
    accept,
    file,
    onChange,
}: {
    label: string;
    accept: string;
    file: File | null;
    onChange: (file: File | null) => void;
}) {
    const id = useId();

    return (
        <FormField>
            <Text as="label" htmlFor={id}>
                {label}
            </Text>
            <Row style={{ "--align-items": "center", "--gap": "8px" }}>
                <Button type="button" onClick={() => document.getElementById(id)?.click()}>
                    <Icon icon={faUpload} /> Choose file
                </Button>
                <Text variant="small" color="text-muted" maxLines={1}>
                    {file ? file.name : "No file selected"}
                </Text>
                {file && (
                    <Text as="button" type="button" link onClick={() => onChange(null)}>
                        Clear
                    </Text>
                )}
            </Row>
            <HiddenInput
                id={id}
                type="file"
                accept={accept}
                onChange={(event) => {
                    onChange(event.target.files?.[0] ?? null);
                    event.target.value = "";
                }}
            />
        </FormField>
    );
}

function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (value: boolean) => void }) {
    return (
        <FormField>
            <Text>{label}</Text>
            <Switch isChecked={value} onCheckedChange={onChange} />
        </FormField>
    );
}

interface VideoAttributes {
    nc: boolean;
    subbed: boolean;
    lyrics: boolean;
    uncen: boolean;
    overlap: VideoOverlap;
    source: VideoSource | null;
}

interface BackfillOptions {
    deriveSourceVideo: boolean;
    overwriteAudio: boolean;
    replaceRelatedAudio: boolean;
}

const initialBackfillOptions: BackfillOptions = {
    deriveSourceVideo: true,
    overwriteAudio: false,
    replaceRelatedAudio: false,
};

interface VideoFields extends VideoAttributes, BackfillOptions {
    file: File | null;
    script: File | null;
    backfillAudio: boolean;
}

const initialVideoFields: VideoFields = {
    file: null,
    script: null,
    nc: false,
    subbed: false,
    lyrics: false,
    uncen: false,
    overlap: "NONE",
    source: null,
    backfillAudio: true,
    ...initialBackfillOptions,
};

function BackfillOptionsFields({
    value,
    onChange,
}: {
    value: BackfillOptions;
    onChange: (changes: Partial<BackfillOptions>) => void;
}) {
    return (
        <>
            <Toggle
                label="Derive source video from other entries"
                value={value.deriveSourceVideo}
                onChange={(deriveSourceVideo) => onChange({ deriveSourceVideo })}
            />
            <Toggle
                label="Overwrite existing audio"
                value={value.overwriteAudio}
                onChange={(overwriteAudio) => onChange({ overwriteAudio })}
            />
            <Toggle
                label="Replace related audio"
                value={value.replaceRelatedAudio}
                onChange={(replaceRelatedAudio) => onChange({ replaceRelatedAudio })}
            />
        </>
    );
}

function VideoAttributesForm({
    value,
    onChange,
}: {
    value: VideoAttributes;
    onChange: (changes: Partial<VideoAttributes>) => void;
}) {
    return (
        <>
            <FormFields>
                <FormField>
                    <Text>Overlap</Text>
                    <Listbox
                        value={value.overlap}
                        onValueChange={(overlap) => onChange({ overlap: overlap as VideoOverlap })}
                    >
                        {Object.entries(videoOverlaps).map(([key, label]) => (
                            <ListboxOption key={key} value={key}>
                                {label}
                            </ListboxOption>
                        ))}
                    </Listbox>
                </FormField>
                <FormField>
                    <Text>Source</Text>
                    <Listbox
                        nullable
                        value={value.source}
                        onValueChange={(source) => onChange({ source: source as VideoSource | null })}
                    >
                        <ListboxOption value={null}>None</ListboxOption>
                        {Object.entries(videoSources).map(([key, label]) => (
                            <ListboxOption key={key} value={key}>
                                {label}
                            </ListboxOption>
                        ))}
                    </Listbox>
                </FormField>
            </FormFields>
            <FormFields>
                <Toggle label="NC" value={value.nc} onChange={(nc) => onChange({ nc })} />
                <Toggle label="Subbed" value={value.subbed} onChange={(subbed) => onChange({ subbed })} />
                <Toggle label="Lyrics" value={value.lyrics} onChange={(lyrics) => onChange({ lyrics })} />
                <Toggle label="Uncensored" value={value.uncen} onChange={(uncen) => onChange({ uncen })} />
            </FormFields>
        </>
    );
}

function VideoUploadForm({ entryId, onUploaded }: { entryId: number; onUploaded: () => Promise<unknown> }) {
    const [fields, setFields] = useState(initialVideoFields);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState<string>();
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
        setMessage(undefined);
        try {
            const uploaded = await mutateWithFiles(uploadVideoMutation, {
                input: {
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
                file: fields.file,
            });

            if (fields.script) {
                await mutateWithFiles(uploadScriptMutation, {
                    input: { videoId: uploaded.uploadVideo.id },
                    file: fields.script,
                });
            }

            setFields(initialVideoFields);
            setMessage("Video uploaded.");
            await onUploaded();
        } catch (error) {
            setError(errorMessage(error, "Unable to upload the video."));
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
            {message && (
                <Text role="status" color="text-primary">
                    {message}
                </Text>
            )}
            {error && (
                <Text role="alert" color="text-warning">
                    {error}
                </Text>
            )}
        </Column>
    );
}

function toAttributes(video: EntryVideo): VideoAttributes {
    return {
        nc: video.nc,
        subbed: video.subbed,
        lyrics: video.lyrics,
        uncen: video.uncen,
        overlap: video.overlap,
        source: video.source ?? null,
    };
}

function ConfirmIconButton({
    icon,
    title,
    question,
    confirmLabel,
    onConfirm,
}: {
    icon: IconDefinition;
    title: string;
    question: string;
    confirmLabel: string;
    onConfirm: () => Promise<void>;
}) {
    const [confirming, setConfirming] = useState(false);
    const [busy, setBusy] = useState(false);

    return (
        <>
            <Button type="button" variant="silent" isCircle title={title} onClick={() => setConfirming(true)}>
                <Icon icon={icon} />
            </Button>
            {confirming && (
                <EntityModal title={title} onClose={() => !busy && setConfirming(false)} width={440}>
                    <Column style={{ "--gap": "24px" }}>
                        <Text>{question}</Text>
                        <Row style={{ "--justify-content": "flex-end", "--gap": "8px" }}>
                            <Button type="button" variant="silent" disabled={busy} onClick={() => setConfirming(false)}>
                                Cancel
                            </Button>
                            <Button
                                type="button"
                                variant="warning"
                                disabled={busy}
                                onClick={() => {
                                    setBusy(true);
                                    void onConfirm().finally(() => {
                                        setBusy(false);
                                        setConfirming(false);
                                    });
                                }}
                            >
                                <Busy isBusy={busy}>{confirmLabel}</Busy>
                            </Button>
                        </Row>
                    </Column>
                </EntityModal>
            )}
        </>
    );
}

function MoveFileButton({
    title,
    path,
    extension,
    onMove,
}: {
    title: string;
    path: string;
    extension: string;
    onMove: (path: string) => Promise<unknown>;
}) {
    const [open, setOpen] = useState(false);
    const [value, setValue] = useState(path);
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string>();
    const trimmed = value.trim().replace(/^\/+|\/+$/g, "");
    const isValid = trimmed.toLowerCase().endsWith(extension);

    function close() {
        if (busy) return;

        setOpen(false);
        setError(undefined);
    }

    async function move() {
        if (busy || trimmed === path || !isValid) return;

        setBusy(true);
        setError(undefined);
        try {
            await onMove(trimmed);
            setOpen(false);
        } catch (error) {
            setError(errorMessage(error, "Unable to move the file."));
        } finally {
            setBusy(false);
        }
    }

    return (
        <>
            <Button
                type="button"
                variant="silent"
                isCircle
                title={title}
                onClick={() => {
                    setValue(path);
                    setOpen(true);
                }}
            >
                <Icon icon={faFolderOpen} />
            </Button>
            {open && (
                <EntityModal title={title} onClose={close} width={560}>
                    <Column style={{ "--gap": "16px" }}>
                        <FormField>
                            <Text>New path</Text>
                            <Input
                                value={value}
                                onChange={setValue}
                                inputProps={{
                                    autoFocus: true,
                                    onKeyDown: (event) => {
                                        if (event.key === "Enter") {
                                            event.preventDefault();
                                            void move();
                                        }
                                    },
                                }}
                            />
                        </FormField>
                        {!isValid && (
                            <Text variant="small" color="text-warning">
                                The path must end with {extension}.
                            </Text>
                        )}
                        {error && (
                            <Text role="alert" color="text-warning">
                                {error}
                            </Text>
                        )}
                        <Row style={{ "--justify-content": "flex-end", "--gap": "8px" }}>
                            <Button type="button" variant="silent" disabled={busy} onClick={close}>
                                Cancel
                            </Button>
                            <Button
                                type="button"
                                variant="primary"
                                disabled={busy || trimmed === path || !isValid}
                                onClick={() => void move()}
                            >
                                <Busy isBusy={busy}>Move</Busy>
                            </Button>
                        </Row>
                    </Column>
                </EntityModal>
            )}
        </>
    );
}

function BackfillAudioForm({ videoId }: { videoId: number }) {
    const [backfillAudio] = useMutation(backfillAudioMutation);
    const [options, setOptions] = useState(initialBackfillOptions);
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState<string>();
    const [error, setError] = useState<string>();

    async function run() {
        setBusy(true);
        setError(undefined);
        setMessage(undefined);
        try {
            await backfillAudio({ variables: { input: { videoId, ...options } } });
            setMessage("Backfill queued. Reopen this dialog after the queue finishes to see the audio.");
        } catch (error) {
            setError(errorMessage(error, "Unable to queue the backfill."));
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
            {message && (
                <Text role="status" color="text-primary">
                    {message}
                </Text>
            )}
            {error && (
                <Text role="alert" color="text-warning">
                    {error}
                </Text>
            )}
        </Column>
    );
}

function ExistingVideo({
    pivotId,
    video,
    onChanged,
}: {
    pivotId: number;
    video: EntryVideo;
    onChanged: () => Promise<unknown>;
}) {
    const [deleteVideo] = useMutation(deleteVideoMutation);
    const [moveVideo] = useMutation(moveVideoMutation);
    const [deleteEntryVideo] = useMutation(deleteEntryVideoMutation);
    const [deleteAudio] = useMutation(deleteAudioMutation);
    const [moveAudio] = useMutation(moveAudioMutation);
    const [deleteScript] = useMutation(deleteScriptMutation);
    const [moveScript] = useMutation(moveScriptMutation);
    const [updateVideo] = useMutation(updateVideoMutation);
    const [fields, setFields] = useState(() => toAttributes(video));
    const [busy, setBusy] = useState(false);
    const [message, setMessage] = useState<string>();
    const [error, setError] = useState<string>();
    const original = toAttributes(video);
    const changed = (Object.keys(fields) as Array<keyof VideoAttributes>).filter(
        (key) => fields[key] !== original[key],
    );
    const { audio, videoscript } = video;

    async function run(action: () => Promise<unknown>) {
        setError(undefined);
        setMessage(undefined);
        try {
            await action();
            await onChanged();
        } catch (error) {
            setError(errorMessage(error, "The server rejected the change."));
        }
    }

    async function save() {
        if (busy || !changed.length) return;

        setBusy(true);
        setError(undefined);
        setMessage(undefined);
        try {
            await updateVideo({
                variables: {
                    id: video.id,
                    input: Object.fromEntries(changed.map((key) => [key, fields[key]])) as UpdateVideoInput,
                },
            });
            setMessage("Video saved.");
            await onChanged();
        } catch (error) {
            setError(errorMessage(error, "Unable to save the video."));
        } finally {
            setBusy(false);
        }
    }

    const status = (
        <>
            {message && (
                <Text role="status" color="text-primary">
                    {message}
                </Text>
            )}
            {error && (
                <Text role="alert" color="text-warning">
                    {error}
                </Text>
            )}
        </>
    );

    return (
        <Card>
            <Column style={{ "--gap": "16px" }}>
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
                                await onChanged();
                            }}
                        />
                        <ConfirmIconButton
                            icon={faXmark}
                            title="Detach from entry"
                            question="Detach this video from the entry? The video is kept."
                            confirmLabel="Detach"
                            onConfirm={() => run(() => deleteEntryVideo({ variables: { id: pivotId } }))}
                        />
                        <ConfirmIconButton
                            icon={faTrash}
                            title="Delete video"
                            question={`Delete ${video.basename} and its script? The files are removed from storage.`}
                            confirmLabel="Delete video"
                            onConfirm={() => run(() => deleteVideo({ variables: { id: video.id } }))}
                        />
                    </Row>
                </Row>
                {status}
                <TabPanels
                    tabs={videoTabs}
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
                                                    await onChanged();
                                                }}
                                            />
                                            <ConfirmIconButton
                                                icon={faTrash}
                                                title="Delete audio"
                                                question={`Delete ${audio.basename}? The file is removed from storage.`}
                                                confirmLabel="Delete audio"
                                                onConfirm={() =>
                                                    run(() => deleteAudio({ variables: { id: audio.id } }))
                                                }
                                            />
                                        </Row>
                                    )}
                                </Row>
                                <VideoMediaUpload videoId={video.id} kind="audio" onUploaded={onChanged} />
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
                                                    await onChanged();
                                                }}
                                            />
                                            <ConfirmIconButton
                                                icon={faTrash}
                                                title="Delete script"
                                                question={`Delete ${videoscript.path}? The file is removed from storage.`}
                                                confirmLabel="Delete script"
                                                onConfirm={() =>
                                                    run(() => deleteScript({ variables: { id: videoscript.id } }))
                                                }
                                            />
                                        </Row>
                                    )}
                                </Row>
                                <VideoMediaUpload videoId={video.id} kind="script" onUploaded={onChanged} />
                            </>
                        ),
                    }}
                />
            </Column>
        </Card>
    );
}

const videoTabs = [
    { key: "video", label: "Video" },
    { key: "audio", label: "Audio" },
    { key: "script", label: "Script" },
] as const;

function VideoMediaUpload({
    videoId,
    kind,
    onUploaded,
}: {
    videoId: number;
    kind: "audio" | "script";
    onUploaded: () => Promise<unknown>;
}) {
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
                await mutateWithFiles(uploadAudioMutation, { input: { videoId }, file });
            } else {
                await mutateWithFiles(uploadScriptMutation, { input: { videoId }, file });
            }
            setFile(null);
            await onUploaded();
        } catch (error) {
            setError(errorMessage(error, `Unable to upload the ${kind}.`));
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

function AttachVideoForm({
    entryId,
    attachedIds,
    onAttached,
}: {
    entryId: number;
    attachedIds: Array<number>;
    onAttached: () => Promise<unknown>;
}) {
    const client = useApolloClient();
    const [saveEntryVideo] = useMutation(saveEntryVideoMutation);
    const [search, setSearch] = useState("");
    const [results, setResults] = useState<EntryMediaSearchVideosQuery["search"]["videos"]["data"]>();
    const [busyId, setBusyId] = useState<number>();
    const [error, setError] = useState<string>();

    async function runSearch() {
        const term = search.trim();

        if (!term) return;

        setError(undefined);
        try {
            const { data } = await client.query({
                query: searchVideosQuery,
                variables: { search: term },
                fetchPolicy: "no-cache",
            });
            setResults(data?.search.videos.data ?? []);
        } catch (error) {
            setError(errorMessage(error, "Unable to search videos."));
        }
    }

    async function attach(videoId: number) {
        setBusyId(videoId);
        setError(undefined);
        try {
            await saveEntryVideo({ variables: { input: { videoId, entryId } } });
            await onAttached();
        } catch (error) {
            setError(errorMessage(error, "Unable to attach the video."));
        } finally {
            setBusyId(undefined);
        }
    }

    return (
        <Column style={{ "--gap": "16px" }}>
            <Row style={{ "--align-items": "flex-end", "--gap": "8px" }}>
                <FormField style={{ flex: 1 }}>
                    <Text>Search videos</Text>
                    <Input
                        value={search}
                        onChange={setSearch}
                        inputProps={{
                            placeholder: "Basename, e.g. Bakemonogatari-OP1",
                            onKeyDown: (event) => {
                                if (event.key === "Enter") {
                                    event.preventDefault();
                                    void runSearch();
                                }
                            },
                        }}
                    />
                </FormField>
                <Button type="button" onClick={() => void runSearch()}>
                    Search
                </Button>
            </Row>
            {results?.length === 0 && <Text color="text-muted">No videos found.</Text>}
            {results?.map((video) => {
                const action = attachedIds.includes(video.id) ? (
                    <Text variant="small" color="text-primary">
                        Attached
                    </Text>
                ) : (
                    <Button
                        type="button"
                        variant="primary"
                        disabled={busyId !== undefined}
                        onClick={() => void attach(video.id)}
                    >
                        <Busy isBusy={busyId === video.id}>Attach</Busy>
                    </Button>
                );
                const entry = video.entries.edges[0]?.node;

                if (!entry) {
                    return (
                        <Row
                            key={video.id}
                            $wrap
                            style={{ "--align-items": "center", "--justify-content": "space-between", "--gap": "8px" }}
                        >
                            <Row style={{ "--align-items": "center", "--gap": "8px" }}>
                                <Icon icon={faFilm} />
                                <Text wrapAnywhere>{video.basename}</Text>
                                {video.tags && <Text color="text-muted">{video.tags}</Text>}
                            </Row>
                            {action}
                        </Row>
                    );
                }

                return (
                    <VideoSummaryCard key={video.id} video={video} entry={entry} theme={entry.theme} append={action} />
                );
            })}
            {error && (
                <Text role="alert" color="text-warning">
                    {error}
                </Text>
            )}
        </Column>
    );
}

type NewVideoMode = "upload" | "attach";

interface NewVideoDraft {
    key: number;
    mode: NewVideoMode;
}

function NewVideoButtons({ onAdd }: { onAdd: (mode: NewVideoMode) => void }) {
    return (
        <Card>
            <Row style={{ "--justify-content": "center", "--align-items": "center", "--gap": "16px" }}>
                <Button
                    type="button"
                    variant="silent"
                    isCircle
                    title="Upload a new video"
                    onClick={() => onAdd("upload")}
                >
                    <Icon icon={faPlus} />
                </Button>
                <Button
                    type="button"
                    variant="silent"
                    isCircle
                    title="Attach an existing video"
                    onClick={() => onAdd("attach")}
                >
                    <Icon icon={faMagnifyingGlass} />
                </Button>
            </Row>
        </Card>
    );
}

function NewVideoCard({
    entryId,
    mode,
    attachedIds,
    onDone,
    onCancel,
}: {
    entryId: number;
    mode: NewVideoMode;
    attachedIds: Array<number>;
    onDone: () => Promise<unknown>;
    onCancel: () => void;
}) {
    return (
        <Card>
            <Column style={{ "--gap": "16px" }}>
                <Row style={{ "--align-items": "center", "--justify-content": "space-between", "--gap": "8px" }}>
                    <Text weight="bold">{mode === "upload" ? "Upload a new video" : "Attach an existing video"}</Text>
                    <Button type="button" variant="silent" isCircle title="Cancel" onClick={onCancel}>
                        <Icon icon={faXmark} />
                    </Button>
                </Row>
                {mode === "upload" ? (
                    <VideoUploadForm entryId={entryId} onUploaded={onDone} />
                ) : (
                    <AttachVideoForm entryId={entryId} attachedIds={attachedIds} onAttached={onDone} />
                )}
            </Column>
        </Card>
    );
}

export function EntryMediaDialog({ entryId, title, onClose }: { entryId: number; title: string; onClose: () => void }) {
    const { data, loading, error, refetch } = useQuery(entryMediaQuery, {
        variables: { id: entryId },
        fetchPolicy: "no-cache",
    });
    const edges = data?.entry?.videos.edges ?? [];
    const attachedIds = edges.map(({ node }) => node.id);
    const [drafts, setDrafts] = useState<Array<NewVideoDraft>>([]);
    const nextDraftKey = useRef(0);

    function addDraft(mode: NewVideoMode) {
        nextDraftKey.current += 1;
        setDrafts((previous) => [...previous, { key: nextDraftKey.current, mode }]);
    }

    function removeDraft(key: number) {
        setDrafts((previous) => previous.filter((draft) => draft.key !== key));
    }

    let content;
    if (loading && !data) {
        content = <Text role="status">Loading videos…</Text>;
    } else if (error) {
        content = (
            <Text role="alert" color="text-warning">
                {error.message}
            </Text>
        );
    } else {
        content = (
            <>
                {edges.map(({ id, node: video }) => (
                    <ExistingVideo
                        pivotId={id}
                        key={`${video.id}:${JSON.stringify(toAttributes(video))}`}
                        video={video}
                        onChanged={refetch}
                    />
                ))}
                {drafts.map((draft) => (
                    <NewVideoCard
                        key={draft.key}
                        entryId={entryId}
                        mode={draft.mode}
                        attachedIds={attachedIds}
                        onCancel={() => removeDraft(draft.key)}
                        onDone={async () => {
                            await refetch();
                            removeDraft(draft.key);
                        }}
                    />
                ))}
                <NewVideoButtons onAdd={addDraft} />
            </>
        );
    }

    return (
        <EntityModal title={title} onClose={onClose} width={1360} minHeight={760}>
            <Column style={{ "--gap": "24px" }}>
                <Column style={{ "--gap": "16px" }}>{content}</Column>
                <Row style={{ "--justify-content": "flex-end" }}>
                    <Button type="button" onClick={onClose}>
                        Close
                    </Button>
                </Row>
            </Column>
        </EntityModal>
    );
}
