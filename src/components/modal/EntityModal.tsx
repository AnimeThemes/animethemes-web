import { type ReactNode, useEffect, useId, useRef } from "react";
import styled from "styled-components";

import { Text } from "@/components/text/Text";
import theme from "@/theme";

const Dialog = styled.dialog<{ $width: number; $minHeight?: number }>`
    box-sizing: border-box;
    width: min(${({ $width }) => $width}px, calc(100% - 32px));
    min-height: ${({ $minHeight }) => ($minHeight ? `min(${$minHeight}px, 90vh)` : "auto")};
    max-height: 90vh;
    margin: auto;
    padding: 24px;
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 12px;
    background: #26222f;
    color: ${theme.colors["text"]};
    overflow-y: auto;

    &::backdrop {
        background: rgba(0, 0, 0, 0.65);
        backdrop-filter: blur(4px);
    }
`;

const Header = styled.div`
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
    margin-bottom: 24px;
`;

interface EntityModalProps {
    title: string;
    onClose: () => void;
    width?: number;
    minHeight?: number;
    children: ReactNode;
    closeOnOutsideClick?: boolean;
}

export function EntityModal({
    title,
    onClose,
    width = 720,
    minHeight,
    children,
    closeOnOutsideClick = false,
}: EntityModalProps) {
    const ref = useRef<HTMLDialogElement>(null);
    const titleId = useId();

    useEffect(() => {
        const dialog = ref.current;

        if (dialog && !dialog.open) {
            dialog.showModal();
        }

        return () => {
            if (dialog?.open) {
                dialog.close();
            }
        };
    }, []);

    if (typeof document === "undefined") return null;

    return (
        <Dialog
            ref={ref}
            $width={width}
            $minHeight={minHeight}
            aria-labelledby={titleId}
            onCancel={(event) => {
                event.preventDefault();
                onClose();
            }}
            onClick={(event) => {
                if (!closeOnOutsideClick) return;
                if (event.target !== event.currentTarget) return;

                const rect = event.currentTarget.getBoundingClientRect();

                const isOutside =
                    event.clientX < rect.left ||
                    event.clientX > rect.right ||
                    event.clientY < rect.top ||
                    event.clientY > rect.bottom;

                if (isOutside) {
                    onClose();
                }
            }}
        >
            <Header>
                <Text>
                    <span id={titleId}>{title}</span>
                </Text>
            </Header>
            {children}
        </Dialog>
    );
}
