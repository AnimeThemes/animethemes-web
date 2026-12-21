import { useState } from "react";

import { useMutation } from "@apollo/client/react";
import { faFilm } from "@fortawesome/free-solid-svg-icons";

import { Column, Row } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { VideoSummaryCard } from "@/components/card/VideoSummaryCard";
import { FormField } from "@/components/form/FormFields";
import { Input } from "@/components/form/Input";
import { Icon } from "@/components/icon/Icon";
import { Text } from "@/components/text/Text";
import { Toast } from "@/components/toast/Toast";
import { Busy } from "@/components/utils/Busy";
import { useToasts } from "@/context/toastContext";
import { graphql } from "@/graphql/generated";
import { searchVideos } from "@/lib/client/search";
import { getErrorMessage } from "@/utils/errorHandling";

const SAVE_ENTRY_VIDEO_MUTATION = graphql(`
    mutation SaveEntryVideo($input: EntryVideoInput!) {
        saveEntryVideo(input: $input)
    }
`);

export function AttachVideoForm({
    entryId,
    attachedIds,
    onAttached,
}: {
    entryId: number;
    attachedIds: Array<number>;
    onAttached: () => Promise<unknown>;
}) {
    const { dispatchToast } = useToasts();
    const [saveEntryVideo] = useMutation(SAVE_ENTRY_VIDEO_MUTATION);
    const [search, setSearch] = useState("");
    const [results, setResults] = useState<Awaited<ReturnType<typeof searchVideos>>>();
    const [busyId, setBusyId] = useState<number>();
    const [error, setError] = useState<string>();

    async function runSearch() {
        const term = search.trim();

        if (!term) return;

        setError(undefined);
        try {
            setResults(await searchVideos(term));
        } catch (error) {
            setError(getErrorMessage(error, "Unable to search videos."));
        }
    }

    async function attach(videoId: number) {
        setBusyId(videoId);
        setError(undefined);
        try {
            await saveEntryVideo({ variables: { input: { videoId, entryId } } });
            dispatchToast(`video-attach-${videoId}`, <Toast>Video attached.</Toast>);
            await onAttached();
        } catch (error) {
            setError(getErrorMessage(error, "Unable to attach the video."));
        } finally {
            setBusyId(undefined);
        }
    }

    return (
        <Column style={{ "--gap": "16px" }}>
            <Row style={{ "--align-items": "flex-end", "--gap": "8px" }}>
                <FormField style={{ flex: 1 }}>
                    <Text>Search videos</Text>
                    <Input
                        value={search}
                        onChange={setSearch}
                        inputProps={{
                            placeholder: "Basename, e.g. Bakemonogatari-OP1",
                            onKeyDown: (event) => {
                                if (event.key === "Enter") {
                                    event.preventDefault();
                                    void runSearch();
                                }
                            },
                        }}
                    />
                </FormField>
                <Button type="button" onClick={() => void runSearch()}>
                    Search
                </Button>
            </Row>
            {results?.length === 0 && <Text color="text-muted">No videos found.</Text>}
            {results?.map((video) => {
                const action = attachedIds.includes(video.id) ? (
                    <Text variant="small" color="text-primary">
                        Attached
                    </Text>
                ) : (
                    <Button
                        type="button"
                        variant="primary"
                        disabled={busyId !== undefined}
                        onClick={() => void attach(video.id)}
                    >
                        <Busy isBusy={busyId === video.id}>Attach</Busy>
                    </Button>
                );
                const entry = video.entries.edges[0]?.node;

                if (!entry) {
                    return (
                        <Row
                            key={video.id}
                            $wrap
                            style={{ "--align-items": "center", "--justify-content": "space-between", "--gap": "8px" }}
                        >
                            <Row style={{ "--align-items": "center", "--gap": "8px" }}>
                                <Icon icon={faFilm} />
                                <Text wrapAnywhere>{video.basename}</Text>
                                {video.tags && <Text color="text-muted">{video.tags}</Text>}
                            </Row>
                            {action}
                        </Row>
                    );
                }

                return (
                    <VideoSummaryCard key={video.id} video={video} entry={entry} theme={entry.theme} append={action} />
                );
            })}
            {error && (
                <Text role="alert" color="text-warning">
                    {error}
                </Text>
            )}
        </Column>
    );
}
