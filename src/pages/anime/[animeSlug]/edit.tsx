import { useRouter } from "next/router";

import { AnimeEditorPage } from "@/pages/anime/new";

export function getServerSideProps() {
    return { props: { contentMaxWidth: 1440 } };
}

export default function AnimeEditPage() {
    const router = useRouter();
    const slug = typeof router.query.animeSlug === "string" ? router.query.animeSlug : undefined;

    return <AnimeEditorPage key={slug} slug={slug} />;
}
