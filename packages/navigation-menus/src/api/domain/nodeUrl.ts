import { isSafeMenuUrl } from "@webiny/api-core/features/navigationMenus/index.js";
import type { NavigationResolvedSettings } from "@webiny/api-core/features/navigationMenus/index.js";
import { buildMenuUrl, isAbsoluteMenuValue } from "./urls.js";
import type { TrailingSlashMode } from "./settings.js";

export interface ResolvedNodeUrl {
    url: string;
    path: string | null;
}

/** Returns `undefined` when the URL could not be built. */
export function resolveNodeUrl(
    value: string | undefined,
    settings: NavigationResolvedSettings
): ResolvedNodeUrl | undefined {
    if (value === undefined || value === null) {
        return undefined;
    }
    const trimmed = value.trim();
    if (!trimmed || !isSafeMenuUrl(trimmed)) {
        return undefined;
    }

    const baseUrl = settings.value("baseUrl") as string | undefined;
    const url = buildMenuUrl(trimmed, {
        baseUrl,
        trailingSlash: settings.value("trailingSlash") as TrailingSlashMode | undefined
    });
    if (url === undefined || !isSafeMenuUrl(url)) {
        return undefined;
    }

    if (isAbsoluteMenuValue(trimmed)) {
        return { url, path: null };
    }

    const prefix = (baseUrl ?? "").replace(/\/+$/, "");
    const path = url.startsWith(prefix) ? url.slice(prefix.length) : url;
    return { url, path: path || "/" };
}
