import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { ClientAuthMethod } from "~/api/domain/types.js";
import type { OAuthProtocolError } from "~/api/domain/OAuthProtocolError.js";

/** A successful registration (RFC 7591 §3.2.1): the client's id, its secret once, and its metadata. */
export interface ClientRegistrationResponse {
    client_id: string;
    // Seconds since the epoch.
    client_id_issued_at: number;
    // Only for a confidential client, and only in this response: it is stored hashed.
    client_secret?: string;
    // `0`: the secret doesn't expire.
    client_secret_expires_at?: number;
    client_name: string;
    redirect_uris: string[];
    grant_types: string[];
    response_types: string[];
    token_endpoint_auth_method: ClientAuthMethod;
    logo_uri?: string;
    client_uri?: string;
}

/**
 * `POST /oauth/register` (RFC 7591): any client may register, unless the project turned dynamic
 * registration off or limited the hosts its redirect URIs may point to. Registering grants nothing:
 * the person still approves the client on the consent screen. Resolve it from root's scope.
 */
export interface IRegisterClientUseCase {
    execute(body: unknown): Promise<Result<ClientRegistrationResponse, OAuthProtocolError>>;
}

export const RegisterClientUseCase = createAbstraction<IRegisterClientUseCase>(
    "OAuth/RegisterClientUseCase"
);

export namespace RegisterClientUseCase {
    export type Interface = IRegisterClientUseCase;
    export type Response = ClientRegistrationResponse;
}
