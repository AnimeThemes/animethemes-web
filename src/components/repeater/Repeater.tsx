import { type ReactNode, useState } from "react";
import styled from "styled-components";

import type { IconDefinition } from "@fortawesome/fontawesome-svg-core";
import {
    faChevronDown,
    faChevronRight,
    faCopy,
    faGripVertical,
    faPlus,
    faTrash,
} from "@fortawesome/free-solid-svg-icons";
import { Reorder, useDragControls } from "motion/react";

import { Column } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { Icon } from "@/components/icon/Icon";
import theme from "@/theme";

const StyledRepeaterRow = styled.div<{
    $align?: "center" | "flex-end" | "flex-start";
}>`
    display: flex;
    align-items: ${({ $align = "center" }) => $align};
    gap: 8px;
`;

const StyledRepeaterContent = styled.div`
    display: flex;
    align-items: center;
    gap: 16px;
    flex: 1;
    min-width: 0;

    > * {
        flex: 1;
        min-width: 0;
    }
`;

const StyledRepeaterHeader = styled.div`
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;

    width: 100%;
`;

const StyledItemPanel = styled.div<{ $transparent: boolean }>`
    border: 1px solid color-mix(in srgb, ${theme.colors.text} 9%, transparent);
    border-radius: 8px;
    background: ${({ $transparent }) => ($transparent ? "transparent" : theme.colors.solid)};
`;

const StyledItemHeader = styled.div`
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 48px;
    padding: 4px 12px;
`;

const StyledItemTitle = styled.div`
    flex: 1;
    min-width: 0;
    font-weight: 600;
`;

const StyledItemBody = styled.div`
    min-width: 0;
    padding: 16px;
`;

const StyledCollapseTrigger = styled.button`
    display: flex;
    align-items: center;
    gap: 8px;
    width: 100%;
    text-align: left;
    cursor: pointer;
`;

function RepeaterPanel({
    title,
    handle,
    actions,
    transparent,
    initiallyCollapsed,
    renderBody,
}: {
    title: ReactNode;
    handle?: ReactNode;
    actions: ReactNode;
    transparent: boolean;
    initiallyCollapsed?: boolean;
    renderBody: () => ReactNode;
}) {
    const [collapsed, setCollapsed] = useState(initiallyCollapsed ?? false);
    return (
        <StyledItemPanel $transparent={transparent}>
            <StyledItemHeader>
                {handle}
                <StyledItemTitle>
                    {initiallyCollapsed === undefined ? (
                        title
                    ) : (
                        <StyledCollapseTrigger
                            type="button"
                            aria-expanded={!collapsed}
                            onClick={() => setCollapsed(!collapsed)}
                        >
                            <Icon icon={collapsed ? faChevronRight : faChevronDown} /> {title}
                        </StyledCollapseTrigger>
                    )}
                </StyledItemTitle>
                {actions}
            </StyledItemHeader>
            {!collapsed && <StyledItemBody>{renderBody()}</StyledItemBody>}
        </StyledItemPanel>
    );
}

const StyledDragHandle = styled(Button)`
    cursor: grab;
    touch-action: none;

    &:active {
        cursor: grabbing;
    }
`;

function SortableRow({
    id,
    label,
    disabled,
    move,
    children,
}: {
    id: string | number;
    label: string;
    disabled: boolean;
    move: (direction: -1 | 1) => void;
    children: (handle: ReactNode) => ReactNode;
}) {
    const controls = useDragControls();

    return (
        <Reorder.Item
            as="div"
            value={id}
            dragListener={false}
            dragControls={controls}
            style={{ position: "relative", minWidth: 0 }}
        >
            {children(
                <StyledDragHandle
                    type="button"
                    isCircle
                    variant="silent"
                    title={label}
                    disabled={disabled}
                    onPointerDown={(event) => controls.start(event)}
                    onKeyDown={(event) => {
                        if (event.key !== "ArrowUp" && event.key !== "ArrowDown") {
                            return;
                        }

                        event.preventDefault();
                        move(event.key === "ArrowUp" ? -1 : 1);
                    }}
                >
                    <Icon icon={faGripVertical} />
                </StyledDragHandle>,
            )}
        </Reorder.Item>
    );
}

export const RepeaterActionButton = styled(Button)`
    padding: ${({ isCircle }) => (isCircle ? "8px" : "8px 16px")};
    min-width: ${({ isCircle }) => (isCircle ? "34px" : "auto")};
    min-height: 34px;
    font-size: 13px;
    gap: 8px;
    flex-shrink: 0;
`;

interface RepeaterProps<T> {
    value: Array<T>;
    onChange: (value: Array<T>) => void;
    getKey: (item: T) => string | number;
    header?: ReactNode;
    itemTitle?: (item: T, index: number) => ReactNode;
    itemActions?: (item: T, index: number) => ReactNode;
    initiallyCollapsed?: (item: T) => boolean;
    transparentItems?: boolean;
    createItem?: () => T;
    duplicateItem?: (item: T) => T;
    duplicateLabel?: string;
    onAdd?: () => void;
    renderItem: (item: T, update: (item: Partial<T>) => void, index: number) => ReactNode;
    addLabel?: string;
    addIcon?: IconDefinition;
    addIconOnly?: boolean;
    disabled?: boolean;
    reorderable?: boolean;
    onReorder?: (value: Array<T>) => void;
    canRemove?: (item: T) => boolean;
    onRemove?: (item: T) => void;
    removeLabel?: string;
    alignItems?: "center" | "flex-end" | "flex-start";
}

export function Repeater<T>({
    value,
    onChange,
    getKey,
    header,
    itemTitle,
    itemActions,
    initiallyCollapsed,
    transparentItems = false,
    createItem,
    duplicateItem,
    duplicateLabel = "Duplicate item",
    onAdd,
    renderItem,
    addLabel = "Add",
    addIcon = faPlus,
    addIconOnly = false,
    disabled = false,
    reorderable = false,
    onReorder = onChange,
    canRemove,
    onRemove,
    removeLabel = "Remove item",
    alignItems = "flex-end",
}: RepeaterProps<T>) {
    const addItem = () => {
        if (disabled) {
            return;
        }

        if (onAdd) {
            onAdd();
            return;
        }

        if (createItem) {
            onChange([...value, createItem()]);
        }
    };

    function removeItem(index: number) {
        onRemove?.(value[index]);
        onChange(value.filter((_, i) => i !== index));
    }

    function updateItem(index: number, changes: Partial<T>) {
        onChange(value.map((item, i) => (i === index ? { ...item, ...changes } : item)));
    }

    const rows = value.map((item, index) => {
        const key = getKey(item);
        const duplicate = duplicateItem && (
            <Button
                type="button"
                disabled={disabled}
                isCircle={Boolean(itemTitle)}
                variant={itemTitle ? "silent" : "solid"}
                title={duplicateLabel}
                onClick={() => onChange([...value.slice(0, index + 1), duplicateItem(item), ...value.slice(index + 1)])}
            >
                <Icon icon={faCopy} />
            </Button>
        );
        const remove = canRemove?.(item) !== false && (
            <Button
                type="button"
                disabled={disabled}
                isCircle={Boolean(itemTitle)}
                variant={itemTitle ? "silent" : "solid"}
                title={removeLabel}
                onClick={() => removeItem(index)}
            >
                <Icon icon={faTrash} />
            </Button>
        );
        const content = () => renderItem(item, (changes) => updateItem(index, changes), index);
        const row = (handle?: ReactNode) =>
            itemTitle ? (
                <RepeaterPanel
                    key={key}
                    title={itemTitle(item, index)}
                    handle={handle}
                    transparent={transparentItems}
                    initiallyCollapsed={initiallyCollapsed?.(item)}
                    actions={
                        <>
                            {itemActions?.(item, index)}
                            {duplicate}
                            {remove}
                        </>
                    }
                    renderBody={content}
                />
            ) : (
                <StyledRepeaterRow key={key} $align={alignItems}>
                    <StyledRepeaterContent>{content()}</StyledRepeaterContent>
                    {handle}
                    {itemActions?.(item, index)}
                    {duplicate}
                    {remove}
                </StyledRepeaterRow>
            );

        if (!reorderable) {
            return row();
        }

        return (
            <SortableRow
                key={key}
                id={key}
                label={`Reorder item ${index + 1}`}
                disabled={disabled || value.length < 2}
                move={(direction) => {
                    const target = index + direction;

                    if (target < 0 || target >= value.length) {
                        return;
                    }

                    const next = [...value];
                    [next[index], next[target]] = [next[target], next[index]];
                    onReorder(next);
                }}
            >
                {row}
            </SortableRow>
        );
    });

    return (
        <Column style={{ "--gap": "12px" }}>
            {(header || onAdd || createItem) && (
                <StyledRepeaterHeader>
                    {header || <span />}
                    {(onAdd || createItem) && (
                        <RepeaterActionButton
                            type="button"
                            variant="primary"
                            disabled={disabled}
                            onClick={addItem}
                            isCircle={addIconOnly}
                            title={addIconOnly ? addLabel : undefined}
                            aria-label={addIconOnly ? addLabel : undefined}
                        >
                            <Icon icon={addIcon} />
                            {!addIconOnly && addLabel}
                        </RepeaterActionButton>
                    )}
                </StyledRepeaterHeader>
            )}
            {reorderable ? (
                <Reorder.Group
                    as="div"
                    axis="y"
                    values={value.map(getKey)}
                    onReorder={(keys) => {
                        const byKey = new Map(value.map((item) => [getKey(item), item]));
                        onReorder(keys.map((key) => byKey.get(key)!));
                    }}
                    style={{ display: "grid", gap: 12 }}
                >
                    {rows}
                </Reorder.Group>
            ) : (
                rows
            )}
        </Column>
    );
}
