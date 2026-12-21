import { useState } from "react";

import type { IconDefinition } from "@fortawesome/free-solid-svg-icons";

import { Button } from "@/components/button/Button";
import { ConfirmDialog } from "@/components/dialog/ConfirmDialog";
import { Icon } from "@/components/icon/Icon";

export function ConfirmIconButton({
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

    return (
        <>
            <Button type="button" variant="silent" isCircle title={title} onClick={() => setConfirming(true)}>
                <Icon icon={icon} />
            </Button>
            {confirming && (
                <ConfirmDialog
                    title={title}
                    confirmLabel={confirmLabel}
                    onConfirm={async () => {
                        await onConfirm();
                        setConfirming(false);
                    }}
                    onClose={() => setConfirming(false)}
                >
                    {question}
                </ConfirmDialog>
            )}
        </>
    );
}
