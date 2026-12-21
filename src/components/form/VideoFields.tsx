import { useId } from "react";
import styled from "styled-components";

import { faUpload } from "@fortawesome/free-solid-svg-icons";

import { Row } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { FormField, FormFields } from "@/components/form/FormFields";
import Switch from "@/components/form/Switch";
import { Icon } from "@/components/icon/Icon";
import { Listbox, ListboxOption } from "@/components/listbox/Listbox";
import { Text } from "@/components/text/Text";
import type { VideoOverlap, VideoSource } from "@/graphql/generated/graphql";

export const MAX_VIDEO_SIZE = 200 * 1024 * 1024;
export const MAX_AUDIO_SIZE = 100 * 1024 * 1024;
export const MAX_SCRIPT_SIZE = 2 * 1024 * 1024;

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

export const ToggleRow = styled.div`
    display: flex;
    flex-wrap: wrap;
    gap: 16px 32px;
`;

const StyledHiddenInput = styled.input`
    display: none;
`;

export function FilePicker({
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
            <StyledHiddenInput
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

export function Toggle({
    label,
    value,
    onChange,
}: {
    label: string;
    value: boolean;
    onChange: (value: boolean) => void;
}) {
    return (
        <FormField>
            <Text>{label}</Text>
            <Switch isChecked={value} onCheckedChange={onChange} />
        </FormField>
    );
}

export interface VideoAttributes {
    nc: boolean;
    subbed: boolean;
    lyrics: boolean;
    uncen: boolean;
    overlap: VideoOverlap;
    source: VideoSource | null;
}

export interface BackfillOptions {
    deriveSourceVideo: boolean;
    overwriteAudio: boolean;
    replaceRelatedAudio: boolean;
}

export const initialBackfillOptions: BackfillOptions = {
    deriveSourceVideo: true,
    overwriteAudio: false,
    replaceRelatedAudio: false,
};

export interface VideoFields extends VideoAttributes, BackfillOptions {
    file: File | null;
    script: File | null;
    backfillAudio: boolean;
}

export const initialVideoFields: VideoFields = {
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

export function BackfillOptionsFields({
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

export function VideoAttributesForm({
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
