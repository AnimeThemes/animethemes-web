import { AnimeEditorPage } from "@/components/editor/AnimeEditor";
import { SEO } from "@/components/seo/SEO";

export function getStaticProps() {
    return { props: { contentMaxWidth: 1440 } };
}

export default function AnimeCreatePage() {
    return (
        <>
            <SEO title="New anime" />
            <AnimeEditorPage />
        </>
    );
}
