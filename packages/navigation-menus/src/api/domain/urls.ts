import type { TrailingSlashMode } from "./settings.js";

export interface MenuUrlOptions {
    baseUrl?: string;
    trailingSlash?: TrailingSlashMode;
}

const ABSOLUTE_PATTERN = /^(?:https?:|mailto:|tel:|\/\/|#|\?)/i;

/** True when the value is used as entered: no base URL, no trailing-slash change. */
export function isAbsoluteMenuValue(value: string): boolean {
    return ABSOLUTE_PATTERN.test(value);
}

export function buildMenuUrl(value: string, options: MenuUrlOptions): string | undefined {
    const trimmed = value.trim();
    if (!trimmed) {
        return undefined;
    }
    if (isAbsoluteMenuValue(trimmed)) {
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
                if (!result) {
                    result = "/";
                }
            }
        }
    }

    return result + suffix;
}
