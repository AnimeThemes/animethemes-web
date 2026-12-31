import { type SubmitEvent, useRef, useState } from "react";
import { useRouter } from "next/router";

import { DeleteContentButton } from "@/components/button/DeleteContentButton";
import { addedAnimeIds, type AnimeLink, AnimeLinksEditor } from "@/components/editor/AnimeLinksEditor";
import { StudioForm, type StudioFormFields, toStudioDetails } from "@/components/form/StudioForm";
import { EditorLayout, FormSection, FormSectionTitle } from "@/components/layout/EditorLayout";
import { Toast } from "@/components/toast/Toast";
import { useToasts } from "@/context/toastContext";
import type { StudioEditPageQuery } from "@/graphql/generated/graphql";
import useUnsavedChanges from "@/hooks/useUnsavedChanges";
import { saveStudioEditor, type UpsertProgress } from "@/lib/client/editorUpserts";
import { getErrorMessage } from "@/utils/errorHandling";

export type StudioTarget = NonNullable<StudioEditPageQuery["studio"]>;

const TABS = [
    { key: "general", label: "General" },
    { key: "images", label: "Images" },
    { key: "resources", label: "Resources" },
    { key: "anime", label: "Anime" },
] as const;

export function StudioEditor({ target }: { target: StudioTarget }) {
    const { dispatchToast } = useToasts();
    const router = useRouter();
    const markSaved = useUnsavedChanges();
    const progress = useRef<UpsertProgress>(new Map());
    const completedDeletes = useRef(new Set<string>());
    const [original] = useState<StudioFormFields>(() => ({
        ...target,
        ...toStudioDetails(target),
        images: [],
        removedResourceIds: [],
    }));
    const [studio, setStudio] = useState<StudioFormFields>(original);
    const [links, setLinks] = useState<Array<AnimeLink>>(() =>
        target.anime.edges.map((edge) => ({ key: String(edge.id), linkId: edge.id, anime: edge.node })),
    );
    const [removedLinkIds, setRemovedLinkIds] = useState<Array<number>>([]);
    const [activeTab, setActiveTab] = useState<(typeof TABS)[number]["key"]>("general");
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState<string>();

    async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();

        if (busy) {
            return;
        }

        setBusy(true);
        setError(undefined);
        try {
            await saveStudioEditor(
                { ...studio, id: target.id },
                original,
                { addedAnimeIds: addedAnimeIds(links), removedLinkIds },
                progress.current,
                completedDeletes.current,
            );
            markSaved();
            dispatchToast(`studio-save`, <Toast>{studio.name} saved.</Toast>);
            await router.replace(`/studio/${studio.slug || target.slug}`);
        } catch (error) {
            setError(getErrorMessage(error, "Unable to save the studio."));
        } finally {
            setBusy(false);
        }
    }

    return (
        <EditorLayout
            tabs={TABS}
            viewLink={{ label: "View Studio", href: `/studio/${target.slug}` }}
            activeTab={activeTab}
            onTabChange={setActiveTab}
            onSubmit={(event) => void handleSubmit(event)}
            busy={busy}
            canSave
            disabled={busy}
            error={error}
            sidebar={
                <DeleteContentButton
                    kind="studio"
                    id={target.id}
                    title={target.name}
                    disabled={busy}
                    onDeleted={markSaved}
                />
            }
        >
            {activeTab !== "anime" && (
                <FormSection>
                    {activeTab === "general" && <FormSectionTitle>General</FormSectionTitle>}
                    {activeTab === "images" && <FormSectionTitle>Images</FormSectionTitle>}
                    <StudioForm
                        value={studio}
                        setValue={setStudio}
                        section={activeTab}
                        withResources
                        withImages
                        canDeletePublishedImages
                        canDeletePublishedResources
                    />
                </FormSection>
            )}
            {activeTab === "anime" && (
                <FormSection>
                    <AnimeLinksEditor
                        value={links}
                        onChange={setLinks}
                        onRemoveLink={(linkId) => setRemovedLinkIds((previous) => [...previous, linkId])}
                    />
                </FormSection>
            )}
        </EditorLayout>
    );
}
