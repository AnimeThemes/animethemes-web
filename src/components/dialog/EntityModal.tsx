import type { ReactNode } from "react";

import { Dialog, DialogContent } from "@/components/dialog/Dialog";

interface EntityModalProps {
    title: string;
    onClose: () => void;
    width?: number;
    minHeight?: number;
    closeOnOutsideClick?: boolean;
    children: ReactNode;
}

export function EntityModal({
    title,
    onClose,
    width = 720,
    minHeight,
    closeOnOutsideClick = false,
    children,
}: EntityModalProps) {
    return (
        <Dialog open onOpenChange={(open) => !open && onClose()}>
            <DialogContent
                title={title}
                aria-describedby={undefined}
                style={{ maxWidth: width, minHeight: minHeight && `min(${minHeight}px, 90vh)` }}
                onInteractOutside={closeOnOutsideClick ? undefined : (event) => event.preventDefault()}
            >
                {children}
            </DialogContent>
        </Dialog>
    );
}
