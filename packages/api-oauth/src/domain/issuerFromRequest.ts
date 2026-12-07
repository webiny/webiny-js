import { getHeader } from "@webiny/api-kernel-core";

// The first value of a header a chain of proxies may have appended to (`https, http`).
const firstValue = (value: string): string => {
    const [first] = value.split(",");
    return first.trim();
};

/**
 * The API's own URL as the client reached it, for a deployment that doesn't know its public URL.
 * Proxies in front of the API say what the client used: `x-forwarded-host`, `x-forwarded-proto` and
 * `x-forwarded-prefix` (the standalone dev proxy serves the API under `/api`). `null` without a host.
 */
export const issuerFromRequest = (headers: Record<string, string>): string | null => {
    const forwardedHost = firstValue(getHeader(headers, "x-forwarded-host"));
    const host = forwardedHost || getHeader(headers, "host");
    if (!host) {
        return null;
    }

    const proto = firstValue(getHeader(headers, "x-forwarded-proto")) || "https";
    const prefix = firstValue(getHeader(headers, "x-forwarded-prefix")).replace(/\/+$/, "");

    return `${proto}://${host}${prefix}`;
};
