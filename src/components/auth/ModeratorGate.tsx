import type { ReactNode } from "react";

import { LoginGate } from "@/components/auth/LoginGate";
import { Card } from "@/components/card/Card";
import { Text } from "@/components/text/Text";
import useAuth from "@/hooks/useAuth";

interface ModeratorGateProps {
    children?: ReactNode;
}

export function ModeratorGate({ children }: ModeratorGateProps) {
    const { me, permissions, isLoading } = useAuth();

    if (isLoading) {
        return <Text role="status">Loading…</Text>;
    }

    if (!me) {
        return (
            <Card>
                <LoginGate />
            </Card>
        );
    }

    if (!permissions?.isModerator) {
        return (
            <Card $color="text-warning">
                <Text role="alert">Moderator access is required.</Text>
            </Card>
        );
    }

    return <>{children}</>;
}
