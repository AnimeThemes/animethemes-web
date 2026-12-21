import { type ReactNode, useState } from "react";

import { Column, Row } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { Dialog, DialogContent } from "@/components/dialog/Dialog";
import { Text } from "@/components/text/Text";
import { Busy } from "@/components/utils/Busy";
import { getErrorMessage } from "@/utils/errorHandling";

interface ConfirmDialogProps {
    title: string;
    children: ReactNode;
    confirmLabel: string;
    onConfirm: () => void | Promise<void>;
    onClose: () => void;
}

export function ConfirmDialog({ title, children, confirmLabel, onConfirm, onClose }: ConfirmDialogProps) {
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string>();

    async function confirm() {
        setBusy(true);
        setError(undefined);

        try {
            await onConfirm();
        } catch (error) {
            setError(getErrorMessage(error, "The action failed."));
        } finally {
            setBusy(false);
        }
    }

    return (
        <Dialog open onOpenChange={(open) => !open && !busy && onClose()}>
            <DialogContent title={title}>
                <Column style={{ "--gap": "24px" }}>
                    <Text as="p">{children}</Text>
                    {error && (
                        <Text role="alert" color="text-warning">
                            {error}
                        </Text>
                    )}
                    <Row style={{ "--justify-content": "flex-end", "--gap": "8px" }}>
                        <Button type="button" variant="silent" disabled={busy} onClick={onClose}>
                            Cancel
                        </Button>
                        <Button type="button" variant="warning" disabled={busy} onClick={() => void confirm()}>
                            <Busy isBusy={busy}>{confirmLabel}</Busy>
                        </Button>
                    </Row>
                </Column>
            </DialogContent>
        </Dialog>
    );
}
