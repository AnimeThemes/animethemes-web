import { type Dispatch, type ReactNode, type SetStateAction, useRef, useState } from "react";
import styled from "styled-components";

import { Button } from "@/components/button/Button";
import { EntityModal } from "@/components/dialog/EntityModal";
import { Text } from "@/components/text/Text";
import { Busy } from "@/components/utils/Busy";
import { getErrorMessage } from "@/utils/errorHandling";

const StyledFormContent = styled.div`
    display: flex;
    flex-direction: column;
    gap: 24px;
`;

const StyledFields = styled.div`
    display: flex;
    flex-direction: column;
    gap: 16px;
`;

const StyledActions = styled.div`
    display: flex;
    justify-content: flex-end;
    gap: 12px;
    margin-top: 24px;
`;

const StyledErrorMessage = styled.div`
    padding: 12px 16px;
    border: 1px solid rgba(255, 100, 100, 0.25);
    border-radius: 8px;
    background: rgba(255, 100, 100, 0.08);
    color: #ff9999;
`;

export interface EntityCreateModalProps<TDraft> {
    title: string;
    submitLabel?: string;
    initialValue: () => TDraft;
    renderFields: (value: TDraft, setValue: Dispatch<SetStateAction<TDraft>>) => ReactNode;
    isValid?: (value: TDraft) => boolean;
    onCreate: (value: TDraft) => void | Promise<void>;
    onClose: () => void;
}

export function EntityCreateModal<TDraft>({
    title,
    submitLabel = "Create",
    initialValue,
    renderFields,
    isValid,
    onCreate,
    onClose,
}: EntityCreateModalProps<TDraft>) {
    const [value, setValue] = useState<TDraft>(initialValue);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const savingRef = useRef(false);

    const valid = isValid?.(value) ?? true;

    const handleClose = () => {
        if (savingRef.current) return;

        onClose();
    };

    const handleSubmit = async () => {
        if (!valid || savingRef.current) return;

        savingRef.current = true;

        setSaving(true);
        setError(null);

        try {
            await onCreate(value);
        } catch (error) {
            setError(getErrorMessage(error, "Failed to save entity."));
        } finally {
            savingRef.current = false;
            setSaving(false);
        }
    };

    return (
        <EntityModal title={title} onClose={handleClose} width={1360}>
            <StyledFormContent
                onKeyDown={(event) => {
                    if (
                        event.key === "Enter" &&
                        event.target instanceof HTMLInputElement &&
                        !event.nativeEvent.isComposing
                    ) {
                        event.preventDefault();
                        event.stopPropagation();

                        void handleSubmit();
                    }
                }}
            >
                <StyledFields>{renderFields(value, setValue)}</StyledFields>
                {error && (
                    <StyledErrorMessage role="alert">
                        <Text>{error}</Text>
                    </StyledErrorMessage>
                )}
                <StyledActions>
                    <Button type="button" disabled={saving} onClick={handleClose}>
                        Cancel
                    </Button>
                    <Button
                        type="button"
                        variant="primary"
                        disabled={!valid || saving}
                        onClick={() => void handleSubmit()}
                    >
                        <Busy isBusy={saving}>{submitLabel}</Busy>
                    </Button>
                </StyledActions>
            </StyledFormContent>
        </EntityModal>
    );
}
