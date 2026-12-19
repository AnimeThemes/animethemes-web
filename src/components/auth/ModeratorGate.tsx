import type { ReactNode } from "react";

import { LoginGate } from "@/components/auth/LoginGate";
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
        return <LoginGate />;
    }

    if (!permissions?.isModerator) {
        return <Text role="alert">Moderator access is required.</Text>;
    }

    return <>{children}</>;
}