import { type Dispatch, type ReactNode, type SetStateAction, useState } from "react";
import styled from "styled-components";

import { faMagnifyingGlass, faPen, faPlus } from "@fortawesome/free-solid-svg-icons";

import { Button } from "@/components/button/Button";
import { EntityCreateModal, type EntityCreateModalProps } from "@/components/dialog/EntityCreateModal";
import { EntitySearchModal } from "@/components/dialog/EntitySearchModal";
import { Icon } from "@/components/icon/Icon";
import { Repeater, RepeaterActionButton } from "@/components/repeater/Repeater";
import { Text } from "@/components/text/Text";
import { Busy } from "@/components/utils/Busy";
import createLocalId from "@/utils/createLocalId";
import { getErrorMessage } from "@/utils/errorHandling";

export interface EntityRepeaterItem<TEntity> {
    id: string;
    linkId?: number;
    entity: TEntity;
}

const StyledHeaderContent = styled.div`
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex: 1;
    min-width: 0;
    gap: 12px;
`;

const StyledItemRow = styled.div`
    display: flex;
    align-items: center;
    gap: 12px;
    width: 100%;
`;

const StyledCardContent = styled.div`
    flex: 1;
    min-width: 0;
`;

type EntityModalState<TDraft> = "search" | "create" | { type: "edit"; id: string; draft: TDraft } | null;

export interface EntityRepeaterProps<TEntity extends TDraft & { id?: number }, TDraft> {
    header: ReactNode;
    entityLabel: string;
    value: Array<EntityRepeaterItem<TEntity>>;
    onChange: Dispatch<SetStateAction<Array<EntityRepeaterItem<TEntity>>>>;
    search: (term: string) => Promise<Array<TEntity>>;
    getResultKey: (entity: TEntity) => string | number;
    getResultLabel: (entity: TEntity) => string;
    renderResult: (entity: TEntity) => ReactNode;
    renderSaved: (entity: TEntity) => ReactNode;
    initialDraft: () => TDraft;
    loadEditDraft?: (entity: TEntity) => Promise<TDraft>;
    renderFields: EntityCreateModalProps<TDraft>["renderFields"];
    isDraftValid?: (draft: TDraft) => boolean;
    onSave: (draft: TDraft, id?: number) => Promise<TEntity>;
    canDetachPublished?: boolean;
    canEditPublished?: boolean;
    onDetach?: (item: EntityRepeaterItem<TEntity>) => void;
    restoreLink?: (entity: TEntity) => EntityRepeaterItem<TEntity> | undefined;
    resultColumns?: number;
    disabled?: boolean;
}

export function EntityRepeater<TEntity extends TDraft & { id?: number }, TDraft>({
    header,
    entityLabel,
    value,
    onChange,
    search,
    getResultKey,
    getResultLabel,
    renderResult,
    renderSaved,
    initialDraft,
    loadEditDraft,
    renderFields,
    isDraftValid,
    onSave,
    canDetachPublished = false,
    canEditPublished = true,
    onDetach,
    restoreLink,
    resultColumns,
    disabled = false,
}: EntityRepeaterProps<TEntity, TDraft>) {
    const [modal, setModal] = useState<EntityModalState<TDraft>>(null);
    const [loadingEditId, setLoadingEditId] = useState<string>();
    const [editError, setEditError] = useState<string>();
    const editModal = typeof modal === "object" ? modal : null;
    const editingItem = editModal ? value.find((item) => item.id === editModal.id) : undefined;
    const actionsDisabled = disabled || loadingEditId !== undefined;

    async function openEdit(item: EntityRepeaterItem<TEntity>) {
        setEditError(undefined);

        if (!loadEditDraft) {
            setModal({ type: "edit", id: item.id, draft: item.entity });
            return;
        }

        setLoadingEditId(item.id);

        try {
            const draft = await loadEditDraft(item.entity);

            setModal({ type: "edit", id: item.id, draft });
        } catch (error) {
            setEditError(getErrorMessage(error, `Unable to load ${entityLabel}.`));
        } finally {
            setLoadingEditId(undefined);
        }
    }

    const close = () => setModal(null);
    const isLinked = (entity: TEntity) => entity.id !== undefined && value.some((item) => item.entity.id === entity.id);

    const addExisting = (entity: TEntity) => {
        if (isLinked(entity)) {
            close();
            return;
        }

        const item = restoreLink?.(entity) ?? {
            id: createLocalId(),
            entity,
        };

        onChange((previous) => [...previous, item]);

        close();
    };

    const saveNew = async (draft: TDraft) => {
        const entity = await onSave(draft);

        addExisting(entity);
    };

    const saveEdit = async (item: EntityRepeaterItem<TEntity>, draft: TDraft) => {
        const entity = await onSave(draft, item.entity.id);

        onChange((previous) => previous.map((row) => (row.id === item.id ? { ...row, entity } : row)));

        close();
    };

    return (
        <>
            <Repeater
                canRemove={(item) => canDetachPublished || item.linkId === undefined}
                onRemove={onDetach}
                removeLabel={`Detach ${entityLabel}`}
                header={
                    <StyledHeaderContent>
                        {header}
                        <RepeaterActionButton
                            type="button"
                            variant="primary"
                            isCircle
                            title={`Create ${entityLabel}`}
                            aria-label={`Create ${entityLabel}`}
                            disabled={actionsDisabled}
                            onClick={() => setModal("create")}
                            style={{ marginLeft: "auto" }}
                        >
                            <Icon icon={faPlus} />
                        </RepeaterActionButton>
                    </StyledHeaderContent>
                }
                value={value}
                onChange={onChange}
                getKey={(item) => item.id}
                alignItems="center"
                disabled={actionsDisabled}
                onAdd={() => setModal("search")}
                addLabel={`Search ${entityLabel}`}
                addIcon={faMagnifyingGlass}
                addIconOnly
                renderItem={(item) => (
                    <StyledItemRow>
                        <StyledCardContent>{renderSaved(item.entity)}</StyledCardContent>
                        {(canEditPublished || item.entity.id === undefined) && (
                            <Button
                                type="button"
                                disabled={actionsDisabled}
                                aria-label={`Edit ${entityLabel}`}
                                onClick={() => void openEdit(item)}
                            >
                                <Busy isBusy={loadingEditId === item.id}>
                                    <Icon icon={faPen} />
                                </Busy>
                            </Button>
                        )}
                    </StyledItemRow>
                )}
            />
            {editError && <Text role="alert">{editError}</Text>}
            {modal === "search" && (
                <EntitySearchModal
                    title={`Search ${entityLabel}`}
                    search={async (term) => (await search(term)).filter((entity) => !isLinked(entity))}
                    columns={resultColumns}
                    getKey={getResultKey}
                    getLabel={getResultLabel}
                    renderResult={renderResult}
                    onSelect={addExisting}
                    onClose={close}
                />
            )}
            {modal === "create" && (
                <EntityCreateModal<TDraft>
                    title={`Create ${entityLabel}`}
                    submitLabel="Save"
                    initialValue={initialDraft}
                    renderFields={renderFields}
                    isValid={isDraftValid}
                    onCreate={saveNew}
                    onClose={close}
                />
            )}
            {editModal && editingItem && (
                <EntityCreateModal<TDraft>
                    key={editingItem.id}
                    title={`Edit ${entityLabel}`}
                    submitLabel="Save"
                    initialValue={() => editModal.draft}
                    renderFields={renderFields}
                    isValid={isDraftValid}
                    onCreate={(draft) => saveEdit(editingItem, draft)}
                    onClose={close}
                />
            )}
        </>
    );
}
