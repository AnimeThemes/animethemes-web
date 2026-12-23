import { useRouter } from "next/router";

import { skipToken, useQuery } from "@apollo/client/react";

import { graphql } from "@/graphql/generated";
import type { SubmissionType } from "@/graphql/generated/graphql";
import useAuth from "@/hooks/useAuth";
import { getSubmissionEntity } from "@/utils/submissionTypes";

const USE_SUBMISSION_APPEND_QUERY = graphql(`
    query UseSubmissionAppend($id: Int!) {
        submission(id: $id) {
            id
            type
            status
            submitter {
                id
            }
            anime {
                id
            }
            artist {
                id
            }
            rootChange {
                id
                animeSubmission {
                    id
                    slug
                    year
                    season
                    format
                    synopsis
                    title {
                        romaji
                        english
                        native
                    }
                }
            }
        }
    }
`);

export default function useSubmissionAppend(type: SubmissionType, entityId?: number) {
    const router = useRouter();
    const { me } = useAuth();
    const raw = router.query.submission;
    const id = typeof raw === "string" ? Number(raw) : NaN;
    const valid = Number.isSafeInteger(id) && id > 0;

    const { data, loading, error } = useQuery(
        USE_SUBMISSION_APPEND_QUERY,
        me && valid ? { variables: { id }, fetchPolicy: "no-cache" } : skipToken,
    );

    if (raw === undefined) {
        return { loading: false };
    }

    if (loading || (valid && me && !data && !error)) {
        return { loading: true };
    }

    const submission = data?.submission;
    const entity = submission && getSubmissionEntity(submission);

    if (!submission || submission.type !== type || entity?.id !== entityId) {
        return { loading: false, error: error?.message ?? "Submission not found." };
    }

    if (submission.submitter?.id !== me?.id || submission.status !== "PENDING") {
        return { loading: false, error: "This submission can no longer be edited." };
    }

    return { loading: false, submission };
}
