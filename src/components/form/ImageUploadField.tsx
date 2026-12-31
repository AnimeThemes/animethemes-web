import { useEffect, useId, useMemo } from "react";
import styled, { css } from "styled-components";

import { faRotateLeft, faTrash, faUpload } from "@fortawesome/free-solid-svg-icons";

import { Column, Row } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { Icon } from "@/components/icon/Icon";
import { Text } from "@/components/text/Text";
import theme from "@/theme";
import createLocalId from "@/utils/createLocalId";

export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];
export const MAX_IMAGE_SIZE = 10 * 1024 * 1024;

export interface ImageUploadFields {
    id: string;
    file: File;
}

export interface CurrentImage {
    id: number;
    link: string;
}

type PreviewSize = "small" | "large";

const previewSizes: Record<PreviewSize, { width: number; height: number }> = {
    small: { width: 120, height: 180 },
    large: { width: 200, height: 300 },
};

const StyledHiddenInput = styled.input`
    display: none;
`;

const StyledComparison = styled.div`
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 220px), 1fr));
    gap: 24px;
    align-items: start;
`;

const StyledPreviews = styled.div`
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
`;

const StyledPreview = styled.figure<{ $size: PreviewSize }>`
    position: relative;
    display: grid;
    gap: 6px;
    margin: 0;

    ${({ $size }) => css`
        width: ${previewSizes[$size].width}px;
    `}
`;

const StyledPreviewImage = styled.img<{ $size: PreviewSize }>`
    object-fit: cover;
    border-radius: 4px;
    background-color: ${theme.colors["solid-on-card"]};

    ${({ $size }) => css`
        width: ${previewSizes[$size].width}px;
        height: ${previewSizes[$size].height}px;
    `}
`;

const StyledRemoveButton = styled(Button)`
    position: absolute;
    top: 4px;
    right: 4px;
`;

interface ImageUploadFieldProps {
    label?: string;
    value: Array<ImageUploadFields>;
    onChange: (value: Array<ImageUploadFields>) => void;
    current?: Array<CurrentImage>;
    removedImageIds?: Array<number>;
    onRemoveCurrent?: (ids: Array<number>) => void;
    multiple?: boolean;
    size?: PreviewSize;
    onError?: (message: string) => void;
}

export function ImageUploadField({
    label = "Image",
    value,
    onChange,
    current,
    removedImageIds = [],
    onRemoveCurrent,
    multiple = false,
    size = "small",
    onError,
}: ImageUploadFieldProps) {
    const inputId = useId();
    const previews = useMemo(() => value.map((image) => URL.createObjectURL(image.file)), [value]);

    useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews]);

    function handleFiles(files: FileList | null) {
        const selected = Array.from(files ?? []);
        const valid = selected.filter(
            (file) => ACCEPTED_IMAGE_TYPES.includes(file.type) && file.size <= MAX_IMAGE_SIZE,
        );

        if (valid.length !== selected.length) {
            onError?.("Images must be JPEG, PNG, WebP or AVIF files up to 10 MB.");
        }

        const images = valid.map((file) => ({ id: createLocalId(), file }));

        onChange(multiple ? [...value, ...images] : images.slice(0, 1));
    }

    const newImages = (
        <Column style={{ "--gap": "8px" }}>
            {current !== undefined && <Text color="text-muted">New</Text>}
            {value.length > 0 ? (
                <StyledPreviews>
                    {value.map((image, index) => (
                        <StyledPreview key={image.id} $size={size}>
                            <StyledPreviewImage $size={size} src={previews[index]} alt={image.file.name} />
                            <Text variant="small" color="text-muted" maxLines={1} title={image.file.name}>
                                {image.file.name}
                            </Text>
                            <StyledRemoveButton
                                type="button"
                                variant="warning"
                                isCircle
                                title="Remove image"
                                onClick={() => onChange(value.filter((item) => item.id !== image.id))}
                            >
                                <Icon icon={faTrash} />
                            </StyledRemoveButton>
                        </StyledPreview>
                    ))}
                </StyledPreviews>
            ) : (
                <Text variant="small" color="text-muted">
                    {current !== undefined ? "No new image." : "No image selected."}
                </Text>
            )}
        </Column>
    );

    return (
        <Column style={{ "--gap": "12px" }}>
            <Row style={{ "--align-items": "center", "--justify-content": "space-between", "--gap": "8px" }}>
                <Text as="label" htmlFor={inputId}>
                    {label}
                </Text>
                <Button type="button" onClick={() => document.getElementById(inputId)?.click()}>
                    <Icon icon={faUpload} /> {value.length && !multiple ? "Replace image" : "Choose image"}
                </Button>
            </Row>
            <StyledHiddenInput
                id={inputId}
                type="file"
                accept={ACCEPTED_IMAGE_TYPES.join(",")}
                multiple={multiple}
                onChange={(event) => {
                    handleFiles(event.target.files);
                    event.target.value = "";
                }}
            />
            {current !== undefined ? (
                <StyledComparison>
                    <Column style={{ "--gap": "8px" }}>
                        <Text color="text-muted">Current</Text>
                        {current.length > 0 ? (
                            <StyledPreviews>
                                {current.map((image) => {
                                    const removed = removedImageIds.includes(image.id);

                                    return (
                                        <StyledPreview key={image.id} $size={size}>
                                            <StyledPreviewImage
                                                $size={size}
                                                src={image.link}
                                                style={removed ? { opacity: 0.3 } : undefined}
                                            />
                                            {onRemoveCurrent && (
                                                <StyledRemoveButton
                                                    type="button"
                                                    variant={removed ? "solid" : "warning"}
                                                    isCircle
                                                    onClick={() =>
                                                        onRemoveCurrent(
                                                            removed
                                                                ? removedImageIds.filter((id) => id !== image.id)
                                                                : [...removedImageIds, image.id],
                                                        )
                                                    }
                                                >
                                                    <Icon icon={removed ? faRotateLeft : faTrash} />
                                                </StyledRemoveButton>
                                            )}
                                        </StyledPreview>
                                    );
                                })}
                            </StyledPreviews>
                        ) : (
                            <Text variant="small" color="text-muted">
                                No current image.
                            </Text>
                        )}
                    </Column>
                    {newImages}
                </StyledComparison>
            ) : (
                newImages
            )}
        </Column>
    );
}
