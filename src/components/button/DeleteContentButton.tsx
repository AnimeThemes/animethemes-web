import { useState } from "react";
import { useRouter } from "next/router";

import { faTrash } from "@fortawesome/free-solid-svg-icons";

import { Button } from "@/components/button/Button";
import { ConfirmDialog } from "@/components/dialog/ConfirmDialog";
import { Icon } from "@/components/icon/Icon";
import { Toast } from "@/components/toast/Toast";
import { useToasts } from "@/context/toastContext";
import useAuth from "@/hooks/useAuth";
import { deleteContent } from "@/lib/client/content";

interface DeleteContentButtonProps {
    kind: "anime" | "artist" | "series" | "studio";
    id: number;
    title: string;
    disabled?: boolean;
    onDeleted?: () => void;
}

export function DeleteContentButton({ kind, id, title, disabled = false, onDeleted }: DeleteContentButtonProps) {
    const router = useRouter();
    const { permissions } = useAuth();
    const { dispatchToast } = useToasts();
    const [confirming, setConfirming] = useState(false);

    if (!permissions?.canDeleteContent) {
        return null;
    }

    async function confirm() {
        await deleteContent(kind, id);
        dispatchToast(`delete-${kind}-${id}`, <Toast>{title} was deleted.</Toast>);
        setConfirming(false);
        onDeleted?.();
        await router.push("/");
    }

    return (
        <>
            <Button type="button" variant="warning" disabled={disabled} onClick={() => setConfirming(true)}>
                <Icon icon={faTrash} />
                Delete
            </Button>
            {confirming && (
                <ConfirmDialog
                    title={`Delete ${kind}`}
                    confirmLabel="Delete"
                    onConfirm={confirm}
                    onClose={() => setConfirming(false)}
                >
                    Delete {title}? This cannot be undone.
                </ConfirmDialog>
            )}
        </>
    );
}
