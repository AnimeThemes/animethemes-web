export function toSlug(value: string): string {
    return value
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9\s]/g, "")
        .trim()
        .replace(/\s+/g, "_")
        .toLowerCase();
}

interface ToThemeSlugFields {
    type: string | null;
    sequence?: number | null;
    group?: {
        slug: string;
    } | null;
    slug?: string | null;
}

export function toThemeSlug({ type, sequence, group, slug }: ToThemeSlugFields) {
    const existingSlug = slug?.trim();

    if (existingSlug) {
        return existingSlug;
    }

    if (!type) {
        return "";
    }

    const prefix = type === "IN"
        ? type
        : `${type}${sequence ?? 1}`;

    const groupSlug = group?.slug.trim();

    return groupSlug ? `${prefix}-${groupSlug}` : prefix;
}
