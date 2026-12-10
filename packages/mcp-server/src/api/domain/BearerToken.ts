import { getHeader } from "@webiny/api-kernel-core";

/**
 * The access token a request carries in its `Authorization: Bearer` header (RFC 6750 §2.1), the
 * only way MCP clients send one.
 */
export class BearerToken {
    private static readonly PATTERN = /^Bearer\s+(\S+)\s*$/i;

    private constructor() {}

    /** The token, or `null` when the request carries none. */
    static fromHeaders(headers: Record<string, string>): string | null {
        const match = BearerToken.PATTERN.exec(getHeader(headers, "authorization"));
        if (!match) {
            return null;
        }
        return match[1];
    }
}
