import { type ReactNode, useState } from "react";
import styled from "styled-components";

import { faMagnifyingGlass, faPen, faPlus, faTrash, faXmark } from "@fortawesome/free-solid-svg-icons";

import { Button } from "@/components/button/Button";
import { Icon } from "@/components/icon/Icon";
import { EntityCreateModal, type EntityCreateModalProps } from "@/components/modal/EntityCreateModal";
import { EntitySearchModal } from "@/components/modal/EntitySearchModal";
import { Text } from "@/components/text/Text";
import { Busy } from "@/components/utils/Busy";

const Picker = styled.div`
    display: grid;
    align-content: start;
    gap: 8px;
    min-width: 0;
`;

const PickerHeader = styled.div`
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
    min-height: 36px;
`;

const Actions = styled.div`
    position: relative;
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 4px;
`;

const SelectionConstraint = styled.select`
    position: absolute;
    inset: 0 auto auto 0;
    width: 1px;
    height: 100%;
    opacity: 0;
    pointer-events: none;
`;

const Action = styled(Button)`
    padding: 9px;
`;

const EmptyValue = styled.div`
    display: flex;
    align-items: center;
    min-height: 64px;
    padding: 0 12px;
    border: 1px dashed rgb(128 128 128 / 35%);
    border-radius: 6px;
`;

interface EntityPickerProps<T> {
    label: string;
    required?: boolean;
    readOnly?: boolean;
    value: T | null;
    onChange: (value: T | null) => void;
    onDelete?: (value: T) => void;
    canClear?: boolean;
    search: (term: string) => Promise<Array<T>>;
    describe: (value: T) => string;
    renderCard?: (value: T) => ReactNode;
    getKey: (value: T) => string | number;
    initialValue?: () => T;
    renderFields?: EntityCreateModalProps<T>["renderFields"];
    isValid?: (value: T) => boolean;
    saveNew?: (value: T) => Promise<T>;
    onEdit?: (draft: T, original: T) => void | Promise<void>;
    loadEditDraft?: (value: T) => Promise<T>;
    editSubmitLabel?: string;
    searchPlaceholder?: string;
}

export function EntityPicker<T>({
    label,
    required = false,
    readOnly = false,
    value,
    onChange,
    onDelete,
    canClear = true,
    search,
    describe,
    renderCard,
    getKey,
    initialValue,
    renderFields,
    isValid,
    saveNew,
    onEdit,
    loadEditDraft,
    editSubmitLabel = "Save",
    searchPlaceholder,
}: EntityPickerProps<T>) {
    const [modal, setModal] = useState<"search" | "create" | { draft: T } | null>(null);
    const [loadingEdit, setLoadingEdit] = useState(false);
    const [editError, setEditError] = useState<string>();

    async function openEdit(item: T) {
        setEditError(undefined);

        if (!loadEditDraft) {
            setModal({ draft: item });
            return;
        }

        setLoadingEdit(true);
        try {
            const draft = await loadEditDraft(item);

            setModal({ draft });
        } catch (error) {
            setEditError(error instanceof Error ? error.message : `Unable to load ${label}.`);
        } finally {
            setLoadingEdit(false);
        }
    }

    const close = () => setModal(null);
    const select = (item: T) => {
        onChange(item);
        close();
    };

    return (
        <Picker>
            <PickerHeader>
                <Text>{label}</Text>
                {!readOnly && <Actions>
                    {required && (
                        <SelectionConstraint
                            aria-label={label}
                            required
                            tabIndex={-1}
                            value={value === null ? "" : "selected"}
                            onChange={() => {}}
                        >
                            <option value="">Select {label}</option>
                            <option value="selected" disabled={value === null}>
                                {value && describe(value)}
                            </option>
                        </SelectionConstraint>
                    )}
                    <Action
                        type="button"
                        isCircle
                        variant="silent"
                        title={`Search ${label}`}
                        disabled={loadingEdit}
                        onClick={() => setModal("search")}
                    >
                        <Icon icon={faMagnifyingGlass} />
                    </Action>
                    {initialValue && renderFields && isValid && (
                        <Action
                            type="button"
                            isCircle
                            variant="silent"
                            title={`Create ${label}`}
                            disabled={loadingEdit}
                            onClick={() => setModal("create")}
                        >
                            <Icon icon={faPlus} />
                        </Action>
                    )}
                    {value && onEdit && renderFields && isValid && (
                        <Action
                            type="button"
                            isCircle
                            variant="silent"
                            title={`Edit ${label}`}
                            disabled={loadingEdit}
                            onClick={() => void openEdit(value)}
                        >
                            <Busy isBusy={loadingEdit}>
                                <Icon icon={faPen} />
                            </Busy>
                        </Action>
                    )}
                    {value && canClear && (
                        <Action
                            type="button"
                            isCircle
                            variant="silent"
                            title={`Clear ${label}`}
                            disabled={loadingEdit}
                            onClick={() => onChange(null)}
                        >
                            <Icon icon={faXmark} />
                        </Action>
                    )}
                    {value && onDelete && (
                        <Action
                            type="button"
                            isCircle
                            variant="silent"
                            title={`Delete ${label}`}
                            disabled={loadingEdit}
                            onClick={() => onDelete(value)}
                        >
                            <Icon icon={faTrash} />
                        </Action>
                    )}
                </Actions>}
            </PickerHeader>
            {value ? (
                renderCard ? (
                    renderCard(value)
                ) : (
                    <Text>{describe(value)}</Text>
                )
            ) : (
                <EmptyValue>
                    <Text color="text-muted" variant="small">
                        No {label.toLowerCase()} selected
                    </Text>
                </EmptyValue>
            )}
            {editError && <Text role="alert">{editError}</Text>}
            {!readOnly && modal === "search" && (
                <EntitySearchModal
                    title={`Search ${label}`}
                    placeholder={searchPlaceholder}
                    search={search}
                    getKey={getKey}
                    getLabel={describe}
                    renderResult={renderCard ?? ((item) => <Text>{describe(item)}</Text>)}
                    onSelect={select}
                    onClose={close}
                />
            )}
            {!readOnly && modal === "create" && initialValue && renderFields && isValid && (
                <EntityCreateModal
                    title={`Create ${label}`}
                    submitLabel={saveNew ? "Save" : "Add to form"}
                    initialValue={initialValue}
                    isValid={isValid}
                    renderFields={renderFields}
                    onCreate={async (draft) => select(saveNew ? await saveNew(draft) : draft)}
                    onClose={close}
                />
            )}
            {!readOnly && modal && typeof modal === "object" && value && onEdit && renderFields && isValid && (
                <EntityCreateModal
                    title={`Edit ${label}`}
                    submitLabel={editSubmitLabel}
                    initialValue={() => modal.draft}
                    isValid={isValid}
                    renderFields={renderFields}
                    onCreate={async (draft) => {
                        await onEdit(draft, value);
                        close();
                    }}
                    onClose={close}
                />
            )}
        </Picker>
    );
}
