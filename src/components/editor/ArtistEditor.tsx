import { type SubmitEvent, useRef, useState } from "react";
import { useRouter } from "next/router";

import { DeleteContentButton } from "@/components/button/DeleteContentButton";
import { SubmissionSources } from "@/components/editor/SubmissionSources";
import { type ArtistChoice, ArtistForm, type ArtistFormSection, toArtistChoice } from "@/components/form/ArtistForm";
import { EditorLayout, FormSection, FormSectionTitle } from "@/components/layout/EditorLayout";
import { ArtistPicker } from "@/components/picker/ArtistPicker";
import { SubmissionList } from "@/components/submission/SubmissionList";
import { Toast } from "@/components/toast/Toast";
import { useToasts } from "@/context/toastContext";
import useUnsavedChanges from "@/hooks/useUnsavedChanges";
import {
    saveArtistEditor,
    savePublishedArtist,
    type SubmissionTarget,
    type UpsertProgress,
} from "@/lib/client/editorUpserts";
import { searchArtists } from "@/lib/client/search";
import { getErrorMessage } from "@/utils/errorHandling";

export type EditableArtist = ArtistChoice & { id: number };

const TABS = [
    { key: "general", label: "General" },
    { key: "images", label: "Images" },
    { key: "resources", label: "Resources" },
    { key: "members", label: "Members" },
    { key: "submissions", label: "Submissions" },
] as const;

type Tab = (typeof TABS)[number]["key"];

interface ArtistEditorProps {
    target: EditableArtist;
    isModerator: boolean;
    submission?: SubmissionTarget;
}

export function ArtistEditor({ target, isModerator, submission }: ArtistEditorProps) {
    const router = useRouter();
    const markSaved = useUnsavedChanges();
    const progress = useRef<UpsertProgress>(new Map());
    const completedDeletes = useRef(new Set<string>());
    const [artist, setArtist] = useState<ArtistChoice>(target);
    const [activeTab, setActiveTab] = useState<Tab>("general");
    const [sources, setSources] = useState("");
    const [busy, setBusy] = useState(false);
    const [saved, setSaved] = useState(false);
    const { dispatchToast } = useToasts();
    const [error, setError] = useState<string>();
    const [link, setLink] = useState<{ href: string; label: string }>();

    async function findMembers(search: string) {
        return (await searchArtists(search)).map(toArtistChoice).filter((choice) => choice.id !== target.id);
    }

    async function editMember(draft: ArtistChoice, original: ArtistChoice, select: (member: ArtistChoice) => void) {
        const member = await savePublishedArtist(draft, progress.current, original, completedDeletes.current);

        select(member);
        dispatchToast(`artist-${member.id}`, <Toast>{member.name.main} saved.</Toast>);
    }

    function renderArtistForm(section: ArtistFormSection) {
        return (
            <ArtistForm
                value={artist}
                setValue={setArtist}
                section={section}
                withSynonyms
                canRemovePublished={isModerator}
                renderMemberPicker={(member, select) => (
                    <ArtistPicker
                        label="Member"
                        required
                        value={member}
                        onChange={select}
                        search={findMembers}
                        isModerator={isModerator}
                        onEdit={
                            isModerator && member?.id !== undefined
                                ? (draft, original) => editMember(draft, original, select)
                                : undefined
                        }
                        renderFields={(item, update) => (
                            <ArtistForm
                                value={item}
                                setValue={update}
                                withImages={false}
                                withSynonyms
                                canRemovePublished={isModerator}
                            />
                        )}
                    />
                )}
            />
        );
    }

    async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();

        if (busy || saved || activeTab === "submissions") {
            return;
        }

        setBusy(true);
        setError(undefined);

        try {
            if (!isModerator && !submission && !sources.trim()) {
                throw new Error("Enter the sources supporting your submission.");
            }

            const id = await saveArtistEditor(
                { ...artist, id: target.id },
                target,
                progress.current,
                completedDeletes.current,
                !isModerator,
                sources,
                submission,
            );

            markSaved();
            setSaved(true);

            if (!isModerator) {
                dispatchToast(
                    `submission-${id}`,
                    <Toast>
                        Submission #{id} {submission ? "updated" : "sent for review"}.
                    </Toast>,
                );
                setLink({ href: `/submissions/${id}`, label: "View submission" });
                return;
            }

            dispatchToast(`artist-save`, <Toast>{artist.name.main} saved.</Toast>);
            await router.replace(`/artist/${artist.slug || target.slug}`);
        } catch (error) {
            const message = getErrorMessage(error, "Unable to save the artist.");

            setError(
                progress.current.size ? `${message} Earlier changes were saved. Retry will reuse their IDs.` : message,
            );
        } finally {
            setBusy(false);
        }
    }

    return (
        <EditorLayout
            tabs={TABS.filter((tab) => tab.key !== "submissions" || isModerator)}
            viewLink={{ label: "View Artist", href: `/artist/${target.slug}` }}
            activeTab={activeTab}
            onTabChange={setActiveTab}
            onSubmit={(event) => void handleSubmit(event)}
            busy={busy}
            canSave={!saved && activeTab !== "submissions"}
            disabled={busy || saved}
            error={error}
            link={link}
            sidebar={
                <DeleteContentButton
                    kind="artist"
                    id={target.id}
                    title={target.name.main}
                    disabled={busy}
                    onDeleted={markSaved}
                />
            }
        >
            {activeTab === "submissions" ? (
                <SubmissionList target={{ type: "ARTIST", id: target.id }} />
            ) : (
                <>
                    {!isModerator && !submission && (
                        <SubmissionSources id="artist-submission-sources" value={sources} onChange={setSources} />
                    )}
                    {activeTab === "general" ? (
                        renderArtistForm(activeTab)
                    ) : (
                        <FormSection>
                            {activeTab === "images" && <FormSectionTitle>Images</FormSectionTitle>}
                            {renderArtistForm(activeTab)}
                        </FormSection>
                    )}
                </>
            )}
        </EditorLayout>
    );
}
