import type { Ref } from "react";

import { Row } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { Text } from "@/components/text/Text";

interface InfiniteListFooterProps {
    loadMoreRef: Ref<HTMLDivElement>;
    hasNextPage: boolean;
    isLoadingMore: boolean;
    paginationError?: string;
    retry: () => void;
}

export function InfiniteListFooter({
    loadMoreRef,
    hasNextPage,
    isLoadingMore,
    paginationError,
    retry,
}: InfiniteListFooterProps) {
    return (
        <>
            {hasNextPage && <div ref={loadMoreRef} style={{ minHeight: 1 }} aria-hidden="true" />}
            {isLoadingMore && <Text role="status">Loading more…</Text>}
            {paginationError && (
                <Row style={{ "--align-items": "center", "--gap": "12px" }}>
                    <Text role="alert" color="text-warning">
                        {paginationError}
                    </Text>
                    <Button type="button" onClick={retry}>
                        Retry
                    </Button>
                </Row>
            )}
        </>
    );
}
