import { useEffect, useRef, useState } from "react";

import { getErrorMessage } from "@/utils/errorHandling";

interface InfiniteScrollOptions {
    cursor: string | null | undefined;
    enabled: boolean;
    loadMore: (cursor: string) => Promise<unknown>;
}

export default function useInfiniteScroll({ cursor, enabled, loadMore }: InfiniteScrollOptions) {
    const loadMoreRef = useRef<HTMLDivElement>(null);
    const requestedCursor = useRef<string | null>(null);
    const loadMoreLatest = useRef(loadMore);
    const [paginationError, setPaginationError] = useState<string>();

    useEffect(() => {
        loadMoreLatest.current = loadMore;
    });

    useEffect(() => {
        const sentinel = loadMoreRef.current;
        if (!sentinel || !enabled || paginationError || !cursor) return;

        const observer = new IntersectionObserver(
            ([entry]) => {
                if (!entry.isIntersecting || requestedCursor.current === cursor) return;

                requestedCursor.current = cursor;
                loadMoreLatest.current(cursor).catch((error: unknown) => {
                    setPaginationError(getErrorMessage(error, "Unable to load more."));
                });
            },
            { rootMargin: "200px" },
        );
        observer.observe(sentinel);

        return () => observer.disconnect();
    }, [enabled, paginationError, cursor]);

    function retry() {
        requestedCursor.current = null;
        setPaginationError(undefined);
    }

    return { loadMoreRef, paginationError, retry };
}
