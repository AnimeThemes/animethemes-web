import { useEffect, useRef } from "react";
import { useRouter } from "next/router";

export default function useUnsavedChanges() {
    const { events } = useRouter();
    const savedRef = useRef(false);

    useEffect(() => {
        const currentUrl = new URL(window.location.href);
        const historyState = window.history.state;
        const message = "Unsaved changes. Leave this page?";
        const cancelled = Object.assign(new Error(message), { cancelled: true });

        function warnBeforeUnload(event: BeforeUnloadEvent) {
            if (!savedRef.current) {
                event.preventDefault();
                event.returnValue = true;
            }
        }

        function confirmNavigation(href: string, options: { shallow: boolean }) {
            const next = new URL(href, currentUrl);

            if (savedRef.current || (next.pathname === currentUrl.pathname && next.search === currentUrl.search)) {
                return;
            }
            if (window.confirm(message)) {
                return;
            }
            if (window.location.pathname !== currentUrl.pathname || window.location.search !== currentUrl.search) {
                window.history.pushState(historyState, "", currentUrl.href);
            }

            events.emit("routeChangeError", cancelled, href, options);
            throw cancelled;
        }

        function ignoreCancelledNavigation(event: PromiseRejectionEvent) {
            if (event.reason === cancelled) {
                event.preventDefault();
                event.stopImmediatePropagation();
            }
        }

        events.on("routeChangeStart", confirmNavigation);
        window.addEventListener("beforeunload", warnBeforeUnload);
        window.addEventListener("unhandledrejection", ignoreCancelledNavigation, true);

        return () => {
            events.off("routeChangeStart", confirmNavigation);
            window.removeEventListener("beforeunload", warnBeforeUnload);
            window.removeEventListener("unhandledrejection", ignoreCancelledNavigation, true);
        };
    }, [events]);

    return () => {
        savedRef.current = true;
    };
}
