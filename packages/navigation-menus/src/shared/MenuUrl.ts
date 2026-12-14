import type { TrailingSlashMode } from "./TrailingSlashMode.js";

export interface MenuUrlOptions {
    baseUrl?: string;
    trailingSlash?: TrailingSlashMode;
}

/** A menu URL built from a node's URL value with the `baseUrl` and `trailingSlash` settings. */
export class MenuUrl {
    private static readonly ABSOLUTE_PATTERN = /^(?:https?:|mailto:|tel:|\/\/|#|\?)/i;

    /** True when the value is used as entered: no base URL, no trailing-slash change. */
    static isAbsolute(value: string): boolean {
        return MenuUrl.ABSOLUTE_PATTERN.test(value);
    }

    static build(value: string, options: MenuUrlOptions): string | undefined {
        const trimmed = value.trim();
        if (!trimmed) {
            return undefined;
        }
        if (MenuUrl.isAbsolute(trimmed)) {
            return trimmed;
        }

        const suffixStart = trimmed.search(/[?#]/);
        const rawPath = suffixStart === -1 ? trimmed : trimmed.slice(0, suffixStart);
        const suffix = suffixStart === -1 ? "" : trimmed.slice(suffixStart);

        const path = rawPath.replace(/^\/+/, "");
        const baseUrl = (options.baseUrl ?? "").replace(/\/+$/, "");
        let result = `${baseUrl}/${path}`;

        const segments = path.split("/").filter(Boolean);
        const lastSegment = segments[segments.length - 1] ?? "";
        const isFile = lastSegment.includes(".");

        if (!isFile) {
            if (options.trailingSlash === "add") {
                if (!result.endsWith("/")) {
                    result += "/";
                }
            } else if (options.trailingSlash === "remove") {
                // A bare relative root "/" keeps its slash.
                if (result.endsWith("/") && result !== "/") {
                    result = result.replace(/\/+$/, "");
                }
            }
        }

        return result + suffix;
    }
}
