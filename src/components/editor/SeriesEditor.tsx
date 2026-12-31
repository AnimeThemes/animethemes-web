import { type SubmitEvent, useRef, useState } from "react";
import { useRouter } from "next/router";

import { DeleteContentButton } from "@/components/button/DeleteContentButton";
import { addedAnimeIds, type AnimeLink, AnimeLinksEditor } from "@/components/editor/AnimeLinksEditor";
import { SeriesForm, type SeriesFormFields } from "@/components/form/SeriesForm";
import { EditorLayout, FormSection, FormSectionTitle } from "@/components/layout/EditorLayout";
import { Toast } from "@/components/toast/Toast";
import { useToasts } from "@/context/toastContext";
import type { SeriesEditPageQuery } from "@/graphql/generated/graphql";
import useUnsavedChanges from "@/hooks/useUnsavedChanges";
import { saveSeriesEditor, type UpsertProgress } from "@/lib/client/editorUpserts";
import { getErrorMessage } from "@/utils/errorHandling";

export type SeriesTarget = NonNullable<SeriesEditPageQuery["series"]>;

const TABS = [
    { key: "general", label: "General" },
    { key: "anime", label: "Anime" },
] as const;

export function SeriesEditor({ target }: { target: SeriesTarget }) {
    const { dispatchToast } = useToasts();
    const router = useRouter();
    const markSaved = useUnsavedChanges();
    const progress = useRef<UpsertProgress>(new Map());
    const completedDeletes = useRef(new Set<string>());
    const [original] = useState<SeriesFormFields>({ title: { romaji: target.title.romaji }, slug: target.slug });
    const [series, setSeries] = useState<SeriesFormFields>(original);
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
            await saveSeriesEditor(
                { ...series, id: target.id },
                original,
                { addedAnimeIds: addedAnimeIds(links), removedLinkIds },
                progress.current,
                completedDeletes.current,
            );
            markSaved();
            dispatchToast(`series-save`, <Toast>{series.title.romaji} saved.</Toast>);
            await router.replace(`/series/${series.slug || target.slug}`);
        } catch (error) {
            setError(getErrorMessage(error, "Unable to save the series."));
        } finally {
            setBusy(false);
        }
    }

    return (
        <EditorLayout
            tabs={TABS}
            viewLink={{ label: "View Series", href: `/series/${target.slug}` }}
            activeTab={activeTab}
            onTabChange={setActiveTab}
            onSubmit={(event) => void handleSubmit(event)}
            busy={busy}
            canSave
            disabled={busy}
            error={error}
            sidebar={
                <DeleteContentButton
                    kind="series"
                    id={target.id}
                    title={target.title.romaji}
                    disabled={busy}
                    onDeleted={markSaved}
                />
            }
        >
            {activeTab === "general" && (
                <FormSection>
                    <FormSectionTitle>General</FormSectionTitle>
                    <SeriesForm value={series} setValue={setSeries} />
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
