import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { OAuthProtocolError } from "~/api/domain/OAuthProtocolError.js";

/**
 * A resource Webiny issues tokens for (RFC 8707), at `path` under the API's URL: `""` is the API
 * itself, which is always registered. A feature that serves its own protected resource, such as an
 * MCP endpoint at `/mcp`, registers one more; when it isn't registered, a client asking for it is
 * refused. A token for one resource is refused by every other.
 */
export interface IOAuthResource {
    readonly path: string;
    // What Admin's Connected apps page calls it, next to its URL ("MCP server").
    readonly name: string;
}

export const OAuthResource = createAbstraction<IOAuthResource>("OAuth/Resource");

export namespace OAuthResource {
    export type Interface = IOAuthResource;
}

/**
 * The resource a login is for, as it is stored: the registered resource the client named with
 * `resource`, or `null` for the API itself (named, or no `resource` at all), whose `aud` is the
 * issuer a token is signed by. Anything else is `invalid_target`.
 */
export interface IOAuthResources {
    audienceFor(
        requested: string | undefined,
        apiUrl: string
    ): Result<string | null, OAuthProtocolError>;
}

export const OAuthResources = createAbstraction<IOAuthResources>("OAuth/Resources");

export namespace OAuthResources {
    export type Interface = IOAuthResources;
}
