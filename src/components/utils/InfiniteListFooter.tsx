import type { Ref } from "react";

import { faSpinner } from "@fortawesome/free-solid-svg-icons";

import { Column } from "@/components/box/Flex";
import { Button } from "@/components/button/Button";
import { Icon } from "@/components/icon/Icon";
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
            {isLoadingMore && (
                <Column role="status" aria-label="Loading" style={{ "--align-items": "center" }}>
                    <Text color="text-muted">
                        <Icon icon={faSpinner} className="fa-spin" />
                    </Text>
                </Column>
            )}
            {paginationError && (
                <Column style={{ "--align-items": "center", "--gap": "12px" }}>
                    <Text role="alert" color="text-warning">
                        {paginationError}
                    </Text>
                    <Button type="button" onClick={retry}>
                        Retry
                    </Button>
                </Column>
            )}
        </>
    );
}
