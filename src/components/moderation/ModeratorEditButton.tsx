import Link from "next/link";

import { Button } from "@/components/button/Button";
import useAuth from "@/hooks/useAuth";

export function ModeratorEditButton({ href }: { href: string }) {
    const { permissions } = useAuth();

    if (!permissions?.isModerator) {
        return null;
    }

    return (
        <Button asChild>
            <Link href={href}>Edit</Link>
        </Button>
    );
}
