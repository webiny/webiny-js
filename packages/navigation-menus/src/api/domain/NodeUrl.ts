import { MenuUrlSafety } from "~/api/contracts/index.js";
import type { NavigationResolvedSettings } from "~/api/contracts/index.js";
import { MenuUrl } from "~/shared/MenuUrl.js";
import type { TrailingSlashMode } from "~/shared/TrailingSlashMode.js";

export interface ResolvedNodeUrl {
    url: string;
    path: string | null;
}

/** The URL of a built node: the node type's URL value with the `baseUrl` and `trailingSlash` settings applied. */
export class NodeUrl {
    /** Returns `undefined` when the URL could not be built. */
    static resolve(
        value: string | undefined,
        settings: NavigationResolvedSettings
    ): ResolvedNodeUrl | undefined {
        if (value === undefined || value === null) {
            return undefined;
        }
        const trimmed = value.trim();
        if (!trimmed || !MenuUrlSafety.isSafe(trimmed)) {
            return undefined;
        }

        const rawBaseUrl = settings.value("baseUrl");
        const baseUrl = typeof rawBaseUrl === "string" ? rawBaseUrl : undefined;
        const trailingSlash = NodeUrl.trailingSlash(settings);
        const url = MenuUrl.build(trimmed, { baseUrl, trailingSlash });
        if (url === undefined || !MenuUrlSafety.isSafe(url)) {
            return undefined;
        }

        if (MenuUrl.isAbsolute(trimmed)) {
            return { url, path: null };
        }

        const prefix = (baseUrl ?? "").replace(/\/+$/, "");
        const path = url.startsWith(prefix) ? url.slice(prefix.length) : url;
        return { url, path: path || "/" };
    }

    private static trailingSlash(
        settings: NavigationResolvedSettings
    ): TrailingSlashMode | undefined {
        const rawTrailingSlash = settings.value("trailingSlash");
        if (
            rawTrailingSlash === "leave" ||
            rawTrailingSlash === "add" ||
            rawTrailingSlash === "remove"
        ) {
            return rawTrailingSlash;
        }
        return undefined;
    }
}
