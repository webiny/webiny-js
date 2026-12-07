import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { ApiUrl } from "~/domain/ApiUrl.js";
import type { AuthorizationServerMetadata } from "~/domain/AuthorizationServerMetadata.js";
import type { NetworkError } from "~/domain/errors.js";
import type { NotWebinyApiError } from "~/domain/errors.js";

type DiscoveryError = NotWebinyApiError | NetworkError;

/** Reads a Webiny API's RFC 8414 metadata: every endpoint a login uses comes from it. */
export interface IAuthorizationServerDiscovery {
    discover(apiUrl: ApiUrl): Promise<Result<AuthorizationServerMetadata, DiscoveryError>>;
}

export const AuthorizationServerDiscovery = createAbstraction<IAuthorizationServerDiscovery>(
    "Ctl/AuthorizationServerDiscovery"
);

export namespace AuthorizationServerDiscovery {
    export type Interface = IAuthorizationServerDiscovery;
    export type Error = DiscoveryError;
}
