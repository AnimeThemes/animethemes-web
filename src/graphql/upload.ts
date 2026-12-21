import type { TypedDocumentNode } from "@apollo/client";
import { print } from "@apollo/client/utilities";

import { CLIENT_GRAPHQL_URL } from "@/utils/config";

interface GraphQLResponse<TData> {
    data?: TData | null;
    errors?: Array<{ message: string }>;
}

export async function mutateWithFiles<TData, TVariables extends Record<string, unknown>>(
    mutation: TypedDocumentNode<TData, TVariables>,
    variables: TVariables,
): Promise<TData> {
    if (!CLIENT_GRAPHQL_URL) {
        throw new Error("The GraphQL URL is not configured.");
    }

    const files: Array<[string, File]> = [];

    const operationVariables = Object.fromEntries(
        Object.entries(variables).map(([key, value]) => {
            if (value instanceof File) {
                files.push([key, value]);
                return [key, null];
            }
            return [key, value];
        }),
    );

    const body = new FormData();

    body.append("operations", JSON.stringify({ query: print(mutation), variables: operationVariables }));
    body.append("map", JSON.stringify(Object.fromEntries(files.map(([key], index) => [index, [`variables.${key}`]]))));

    files.forEach(([, file], index) => body.append(String(index), file, file.name));

    const response = await fetch(`${CLIENT_GRAPHQL_URL.replace(/\/+$/, "")}/upload`, {
        method: "POST",
        body,
        credentials: "include",
    });

    if (response.status === 413) {
        throw new Error("The file is too large.");
    }

    const result = (await response.json().catch(() => null)) as GraphQLResponse<TData> | null;

    if (!result) {
        throw new Error(`The server rejected the upload (${response.status}).`);
    }

    if (result.errors?.length) {
        throw new Error(result.errors.map((error) => error.message).join("\n"));
    }

    if (!result.data) {
        throw new Error("The server did not return a result.");
    }

    return result.data;
}
