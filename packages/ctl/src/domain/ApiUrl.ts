import { Result } from "@webiny/feature/api";
import { ApiUrlInvalidError } from "./errors.js";

const METADATA_PATH = "/.well-known/oauth-authorization-server";

/**
 * The URL of a Webiny API: the one its GraphQL endpoint lives under (`<api-url>/graphql`). It's
 * what a person passes to `webinyctl login`, what a profile is keyed by, and the SDK's `endpoint`.
 */
export class ApiUrl {
    private constructor(private readonly url: URL) {}

    /**
     * Accepts what a person is likely to paste: a trailing slash, or the GraphQL endpoint itself
     * (`.../graphql`), are dropped. Query and fragment are dropped too.
     */
    static parse(input: string): Result<ApiUrl, ApiUrlInvalidError> {
        const trimmed = input.trim();

        let url: URL;
        try {
            url = new URL(trimmed);
        } catch {
            return Result.fail(new ApiUrlInvalidError(input));
        }
        if (url.protocol !== "https:" && url.protocol !== "http:") {
            return Result.fail(new ApiUrlInvalidError(input));
        }

        url.search = "";
        url.hash = "";
        url.username = "";
        url.password = "";

        let path = url.pathname.replace(/\/+$/, "");
        if (path.endsWith("/graphql")) {
            path = path.slice(0, -"/graphql".length);
        }
        url.pathname = path || "/";

        return Result.ok(new ApiUrl(url));
    }

    /**
     * Where the authorization server metadata may be, in the order to try them. RFC 8414 §3.1
     * inserts the well-known path between the host and the path (`/.well-known/...<path>`), which
     * is what Webiny answers at when the API sits under a path, e.g. `/api` in standalone. The
     * appended form (`<api-url>/.well-known/...`) is tried next, as many servers serve that.
     */
    metadataUrls(): string[] {
        const path = this.path();
        const inserted = `${this.url.origin}${METADATA_PATH}${path}`;
        const appended = `${this.url.origin}${path}${METADATA_PATH}`;
        if (inserted === appended) {
            return [inserted];
        }
        return [inserted, appended];
    }

    // `host[/path]`, the part a profile name is made from.
    hostAndPath(): string {
        return `${this.url.host}${this.path()}`;
    }

    equals(other: ApiUrl): boolean {
        return this.toString() === other.toString();
    }

    // Without a trailing slash, so `${apiUrl}/graphql` is the GraphQL endpoint.
    toString(): string {
        return `${this.url.origin}${this.path()}`;
    }

    private path(): string {
        if (this.url.pathname === "/") {
            return "";
        }
        return this.url.pathname;
    }
}
