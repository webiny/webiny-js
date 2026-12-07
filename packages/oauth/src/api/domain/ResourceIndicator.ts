import { Result } from "@webiny/feature/api";
import { OAuthProtocolError } from "./OAuthProtocolError.js";

/**
 * A resource a token is for (RFC 8707): an absolute URI without a fragment, e.g. the API itself or
 * `<api>/mcp`. It becomes the token's `aud`. Two indicators are the same resource when they differ
 * only by a trailing slash, which clients add or drop as they like.
 */
export class ResourceIndicator {
    private constructor(private readonly uri: string) {}

    /** A `resource` parameter as a client sent it. */
    static parse(raw: string): Result<ResourceIndicator, OAuthProtocolError> {
        const url = URL.parse(raw);
        if (!url || raw.includes("#")) {
            return Result.fail(
                OAuthProtocolError.invalidTarget(
                    `The resource "${raw}" must be an absolute URI without a fragment.`
                )
            );
        }
        return Result.ok(new ResourceIndicator(raw));
    }

    /** The resource at `path` under the API (`""` is the API itself). */
    static under(apiUrl: string, path: string): ResourceIndicator {
        const base = apiUrl.replace(/\/+$/, "");
        return new ResourceIndicator(`${base}${path}`);
    }

    is(other: ResourceIndicator): boolean {
        return this.normalized() === other.normalized();
    }

    toString(): string {
        return this.uri;
    }

    private normalized(): string {
        return this.uri.replace(/\/+$/, "");
    }
}
