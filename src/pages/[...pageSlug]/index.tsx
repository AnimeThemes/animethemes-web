import styled from "styled-components";
import type { GetStaticPaths, GetStaticProps } from "next";
import Link from "next/link";
import type { MDXRemoteSerializeResult } from "next-mdx-remote";

import { faArrowLeft, faArrowRight } from "@fortawesome/free-solid-svg-icons";
import type { ParsedUrlQuery } from "querystring";

import { Icon } from "@/components/icon/Icon";
import { Markdown } from "@/components/markdown/Markdown";
import { TableOfContents } from "@/components/markdown/TableOfContents";
import { SEO } from "@/components/seo/SEO";
import { Text } from "@/components/text/Text";
import createApolloClient from "@/graphql/createApolloClient";
import { type FragmentType, getFragmentData, graphql } from "@/graphql/generated";
import theme from "@/theme";
import fetchStaticPaths from "@/utils/fetchStaticPaths";
import type { SharedPageProps } from "@/utils/getSharedPageProps";
import getSharedPageProps from "@/utils/getSharedPageProps";
import type { Heading } from "@/utils/rehypeExtractHeadings";
import { serializeMarkdownSafe } from "@/utils/serializeMarkdown";

const StyledGrid = styled.div`
    display: flex;
    gap: 32px;

    & > :nth-child(1) {
        flex: 3;
        min-width: 0;
    }

    & > :nth-child(2) {
        flex: 1;

        @media (max-width: ${theme.breakpoints.mobileMax}) {
            display: none;
        }
    }
`;

const ArrowLink = styled(Link)`
    align-self: flex-start;
    display: flex;
    align-items: center;
    gap: 8px;
`;

const StyledPageNavigation = styled.nav`
    display: flex;
    flex-wrap: wrap;
    gap: 16px;
`;

export const DOCUMENT_PAGE_PAGE = graphql(`
    fragment DocumentPagePage on Page {
        id
        name
        slug
        createdAt
        previous {
            id
            slug
        }
        next {
            id
            slug
        }
    }
`);

const propsQuery = graphql(`
    query DocumentPage($pageSlug: String!) {
        page(slug: $pageSlug) {
            ...DocumentPagePage
            body
        }
    }
`);

const pathsQuery = graphql(`
    query DocumentPageAll {
        pageConnection {
            nodes {
                id
                slug
            }
        }
    }
`);

export interface DocumentPageProps extends SharedPageProps {
    page: FragmentType<typeof DOCUMENT_PAGE_PAGE>;
    source: MDXRemoteSerializeResult;
    headings: Array<Heading>;
}

interface DocumentPageParams extends ParsedUrlQuery {
    pageSlug: Array<string>;
}

export default function DocumentPage({ page: pageFragment, source, headings }: DocumentPageProps) {
    const page = getFragmentData(DOCUMENT_PAGE_PAGE, pageFragment);
    const author = typeof source.frontmatter?.author === "string" ? source.frontmatter.author : undefined;

    const { slug, previous, next } = page;
    const showOverview = !previous && slug !== "wiki";

    return (
        <>
            <PageHeader title={page.name} author={author} createdAt={page.createdAt} />
            <StyledGrid>
                <SEO title={page.name} />
                <Markdown source={source} />
                <TableOfContents headings={headings} />
            </StyledGrid>
            {(showOverview || previous || next) && (
                <StyledPageNavigation aria-label="Page navigation">
                    {showOverview && (
                        <ArrowLink href={slug.startsWith("wiki/") ? "/wiki" : "/blog"}>
                            <Icon icon={faArrowLeft} color="text-disabled" aria-hidden />
                            <Text link color="text-disabled">
                                Back to overview
                            </Text>
                        </ArrowLink>
                    )}
                    {previous && (
                        <ArrowLink href={`/${previous.slug}`} rel="prev">
                            <Icon icon={faArrowLeft} color="text-disabled" aria-hidden />
                            <Text link color="text-disabled">
                                Previous
                            </Text>
                        </ArrowLink>
                    )}
                    {next && (
                        <ArrowLink href={`/${next.slug}`} rel="next" style={{ marginInlineStart: "auto" }}>
                            <Text link color="text-disabled">
                                Next
                            </Text>
                            <Icon icon={faArrowRight} color="text-disabled" aria-hidden />
                        </ArrowLink>
                    )}
                </StyledPageNavigation>
            )}
        </>
    );
}

interface PageHeaderProps {
    title: string;
    author?: string;
    createdAt: string | null;
}

function PageHeader({ title, author, createdAt }: PageHeaderProps) {
    return (
        <div>
            <Text variant="h1">{title}</Text>
            {!!author && (
                <Text variant="small" color="text-muted">
                    By: {author} &bull;{" "}
                </Text>
            )}
            {!!createdAt && (
                <Text variant="small" color="text-muted">
                    {new Date(createdAt).toLocaleDateString("en", { dateStyle: "long" })}
                </Text>
            )}
        </div>
    );
}

export const getStaticProps: GetStaticProps<DocumentPageProps, DocumentPageParams> = async ({ params }) => {
    const client = createApolloClient();

    if (!params) {
        return { notFound: true };
    }

    const { data } = await client.query({
        query: propsQuery,
        variables: {
            pageSlug: params.pageSlug.join("/"),
        },
    });

    if (!data.page) {
        return { notFound: true };
    }

    return {
        props: {
            ...getSharedPageProps(),
            page: data.page,
            ...(await serializeMarkdownSafe(data.page.body)),
        },
        // Revalidate after 1 hour (= 3600 seconds).
        revalidate: 3600,
    };
};

export const getStaticPaths: GetStaticPaths<DocumentPageParams> = () => {
    const client = createApolloClient();

    return fetchStaticPaths(async () => {
        const { data } = await client.query({
            query: pathsQuery,
        });

        return data.pageConnection.nodes.map((page) => ({
            params: {
                pageSlug: page.slug.split("/"),
            },
        }));
    });
};
