import { ModeratorGate } from "@/components/auth/ModeratorGate";
import { Column } from "@/components/box/Flex";
import { SEO } from "@/components/seo/SEO";
import { SubmissionList } from "@/components/submission/SubmissionList";
import { Text } from "@/components/text/Text";

export default function SubmissionsPage() {
    return (
        <>
            <SEO title="Review submissions" />
            <ModeratorGate>
                <Column style={{ "--gap": "24px" }}>
                    <Text variant="h1">Anime submissions</Text>
                    <SubmissionList />
                </Column>
            </ModeratorGate>
        </>
    );
}
