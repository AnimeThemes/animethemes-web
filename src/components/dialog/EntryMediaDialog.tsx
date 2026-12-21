import { useRef, useState } from "react";

import { useQuery } from "@apollo/client/react";
import { faMagnifyingGlass, faPlus, faXmark } from "@fortawesome/free-solid-svg-icons";

import { Column, Row } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { MediaCard } from "@/components/card/MediaCard";
import { EntityModal } from "@/components/dialog/EntityModal";
import { toAttributes, VideoEditor } from "@/components/editor/VideoEditor";
import { AttachVideoForm } from "@/components/form/AttachVideoForm";
import { VideoUploadForm } from "@/components/form/VideoUploadForm";
import { Icon } from "@/components/icon/Icon";
import { Text } from "@/components/text/Text";
import { graphql } from "@/graphql/generated";
import type { EntryMediaDialogQuery } from "@/graphql/generated/graphql";

const ENTRY_MEDIA_DIALOG_QUERY = graphql(`
    query EntryMediaDialog($id: Int!) {
        entry(id: $id) {
            id
            videos {
                edges {
                    id
                    node {
                        id
                        basename
                        path
                        tags
                        resolution
                        nc
                        subbed
                        lyrics
                        uncen
                        overlap
                        source
                        audio {
                            id
                            basename
                            path
                        }
                        videoscript {
                            id
                            path
                        }
                    }
                }
            }
        }
    }
`);

export type EntryVideo = NonNullable<EntryMediaDialogQuery["entry"]>["videos"]["edges"][number]["node"];
type NewVideoMode = "upload" | "attach";

interface NewVideoDraft {
    key: number;
    mode: NewVideoMode;
}

function NewVideoButtons({ onAdd }: { onAdd: (mode: NewVideoMode) => void }) {
    return (
        <MediaCard>
            <Row style={{ "--justify-content": "center", "--align-items": "center", "--gap": "16px" }}>
                <Button
                    type="button"
                    variant="silent"
                    isCircle
                    title="Upload a new video"
                    onClick={() => onAdd("upload")}
                >
                    <Icon icon={faPlus} />
                </Button>
                <Button
                    type="button"
                    variant="silent"
                    isCircle
                    title="Attach an existing video"
                    onClick={() => onAdd("attach")}
                >
                    <Icon icon={faMagnifyingGlass} />
                </Button>
            </Row>
        </MediaCard>
    );
}

function NewVideoCard({
    entryId,
    mode,
    attachedIds,
    onDone,
    onCancel,
}: {
    entryId: number;
    mode: NewVideoMode;
    attachedIds: Array<number>;
    onDone: () => Promise<unknown>;
    onCancel: () => void;
}) {
    return (
        <MediaCard>
            <Row style={{ "--align-items": "center", "--justify-content": "space-between", "--gap": "8px" }}>
                <Text weight="bold">{mode === "upload" ? "Upload a new video" : "Attach an existing video"}</Text>
                <Button type="button" variant="silent" isCircle title="Cancel" onClick={onCancel}>
                    <Icon icon={faXmark} />
                </Button>
            </Row>
            {mode === "upload" ? (
                <VideoUploadForm entryId={entryId} onUploaded={onDone} />
            ) : (
                <AttachVideoForm entryId={entryId} attachedIds={attachedIds} onAttached={onDone} />
            )}
        </MediaCard>
    );
}

export function EntryMediaDialog({ entryId, title, onClose }: { entryId: number; title: string; onClose: () => void }) {
    const { data, loading, error, refetch } = useQuery(ENTRY_MEDIA_DIALOG_QUERY, {
        variables: { id: entryId },
        fetchPolicy: "no-cache",
    });
    const edges = data?.entry?.videos.edges ?? [];
    const attachedIds = edges.map(({ node }) => node.id);
    const [drafts, setDrafts] = useState<Array<NewVideoDraft>>([]);
    const nextDraftKey = useRef(0);

    function addDraft(mode: NewVideoMode) {
        nextDraftKey.current += 1;
        setDrafts((previous) => [...previous, { key: nextDraftKey.current, mode }]);
    }

    function removeDraft(key: number) {
        setDrafts((previous) => previous.filter((draft) => draft.key !== key));
    }

    let content;
    if (loading && !data) {
        content = <Text role="status">Loading videos…</Text>;
    } else if (error) {
        content = (
            <Text role="alert" color="text-warning">
                {error.message}
            </Text>
        );
    } else {
        content = (
            <>
                {edges.map(({ id, node: video }) => (
                    <VideoEditor
                        pivotId={id}
                        key={`${video.id}:${JSON.stringify(toAttributes(video))}`}
                        video={video}
                        onChanged={refetch}
                    />
                ))}
                {drafts.map((draft) => (
                    <NewVideoCard
                        key={draft.key}
                        entryId={entryId}
                        mode={draft.mode}
                        attachedIds={attachedIds}
                        onCancel={() => removeDraft(draft.key)}
                        onDone={async () => {
                            await refetch();
                            removeDraft(draft.key);
                        }}
                    />
                ))}
                <NewVideoButtons onAdd={addDraft} />
            </>
        );
    }

    return (
        <EntityModal title={title} onClose={onClose} width={1360} minHeight={760}>
            <Column style={{ "--gap": "24px" }}>
                <Column style={{ "--gap": "16px" }}>{content}</Column>
                <Row style={{ "--justify-content": "flex-end" }}>
                    <Button type="button" onClick={onClose}>
                        Close
                    </Button>
                </Row>
            </Column>
        </EntityModal>
    );
}
