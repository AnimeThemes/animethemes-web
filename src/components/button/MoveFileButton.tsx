import { useState } from "react";

import { faFolderOpen } from "@fortawesome/free-solid-svg-icons";

import { Column, Row } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { EntityModal } from "@/components/dialog/EntityModal";
import { FormField } from "@/components/form/FormFields";
import { Input } from "@/components/form/Input";
import { Icon } from "@/components/icon/Icon";
import { Text } from "@/components/text/Text";
import { Busy } from "@/components/utils/Busy";
import { getErrorMessage } from "@/utils/errorHandling";

export function MoveFileButton({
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
            setError(getErrorMessage(error, "Unable to move the file."));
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
