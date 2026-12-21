import { useRouter } from "next/router";

import { AnimeEditorPage } from "@/components/editor/AnimeEditor";
import { SEO } from "@/components/seo/SEO";

export function getServerSideProps() {
    return { props: { contentMaxWidth: 1440 } };
}

export default function AnimeEditPage() {
    const router = useRouter();
    const slug = typeof router.query.animeSlug === "string" ? router.query.animeSlug : undefined;

    return (
        <>
            <SEO title="Edit anime" />
            <AnimeEditorPage key={slug} slug={slug} />
        </>
    );
}
