import { MAX_SLUG_LENGTH } from "~/shared/menuSlug.js";
import { MIN_SLUG_LENGTH } from "~/shared/menuSlug.js";
import { SLUG_PATTERN } from "~/shared/menuSlug.js";

export class MenuSlug {
    private static readonly PATTERN = new RegExp(SLUG_PATTERN);

    static isValid(value: string): boolean {
        if (value.length < MIN_SLUG_LENGTH || value.length > MAX_SLUG_LENGTH) {
            return false;
        }
        return MenuSlug.PATTERN.test(value);
    }

    static fromTitle(title: string): string {
        return title
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, "")
            .slice(0, MAX_SLUG_LENGTH)
            .replace(/-+$/, "");
    }
}
