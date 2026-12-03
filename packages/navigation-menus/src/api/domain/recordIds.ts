import { createHash } from "node:crypto";
import type { NavigationMenuBuildKey } from "./NavigationMenuBuild.js";

export const groupRecordId = (groupId: string): string => `g-${groupId}`;

export const settingsRecordId = (menuId: string): string => `s-${menuId}`;

/** `b-` plus the first 32 hex characters of SHA-256 of `slug + "\n" + (language ?? "")`. */
export const buildRecordId = (slug: string, language?: string): string => {
    const hash = createHash("sha256")
        .update(`${slug}\n${language ?? ""}`)
        .digest("hex");
    return `b-${hash.slice(0, 32)}`;
};

export const buildKeyRecordId = (key: NavigationMenuBuildKey): string => {
    return buildRecordId(key.slug, key.language);
};

export const groupRequestRecordId = (groupKey: string): string => `r-${groupKey}`;

export const groupOwnerRecordId = (groupKey: string): string => `o-${groupKey}`;

export const syncStateRecordId = (menuId: string): string => `y-${menuId}`;
