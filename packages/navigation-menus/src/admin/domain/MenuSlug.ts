import { MAX_SLUG_LENGTH } from "~/shared/menuSlug.js";

/** A menu identifier (slug). */
export class MenuSlug {
    /** From a title: lowercase, other runs become "-", at most 64 characters. */
    static fromTitle(title: string): string {
        return title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "")
            .slice(0, MAX_SLUG_LENGTH)
            .replace(/-+$/, "");
    }
}
