import { isSafeMenuUrl } from "~/api/contracts/index.js";
import type { NavigationResolvedSettings } from "~/api/contracts/index.js";
import { buildMenuUrl } from "./urls.js";
import { isAbsoluteMenuValue } from "./urls.js";
import type { TrailingSlashMode } from "~/shared/TrailingSlashMode.js";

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

    const rawBaseUrl = settings.value("baseUrl");
    const baseUrl = typeof rawBaseUrl === "string" ? rawBaseUrl : undefined;
    const rawTrailingSlash = settings.value("trailingSlash");
    let trailingSlash: TrailingSlashMode | undefined;
    if (
        rawTrailingSlash === "leave" ||
        rawTrailingSlash === "add" ||
        rawTrailingSlash === "remove"
    ) {
        trailingSlash = rawTrailingSlash;
    }
    const url = buildMenuUrl(trimmed, { baseUrl, trailingSlash });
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
