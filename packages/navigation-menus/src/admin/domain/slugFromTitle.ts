import { MAX_SLUG_LENGTH } from "~/shared/menuSlug.js";

/** A menu identifier from a title: lowercase, other runs become "-", at most 64 characters. */
export const slugFromTitle = (title: string): string => {
    return title
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .slice(0, MAX_SLUG_LENGTH)
        .replace(/-+$/, "");
};
