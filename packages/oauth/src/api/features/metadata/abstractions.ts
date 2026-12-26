import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { IssuerUnknownError } from "~/api/domain/errors.js";
import type { OAuthIssuer } from "~/api/features/issuer/abstractions.js";

/** Authorization server metadata (RFC 8414 §2). */
export interface AuthorizationServerMetadata {
    issuer: string;
    authorization_endpoint: string;
    token_endpoint: string;
    device_authorization_endpoint: string;
    revocation_endpoint: string;
    // Only while the project allows dynamic client registration (RFC 7591).
    registration_endpoint?: string;
    jwks_uri: string;
    response_types_supported: string[];
    response_modes_supported: string[];
    grant_types_supported: string[];
    code_challenge_methods_supported: string[];
    token_endpoint_auth_methods_supported: string[];
    revocation_endpoint_auth_methods_supported: string[];
    scopes_supported: string[];
    authorization_response_iss_parameter_supported: boolean;
    // Client ID Metadata Documents: a `client_id` may be the `https` URL of the client's metadata.
    client_id_metadata_document_supported: boolean;
}

export interface IGetAuthorizationServerMetadataUseCaseErrors {
    issuerUnknown: IssuerUnknownError;
}

type UseCaseError =
    IGetAuthorizationServerMetadataUseCaseErrors[keyof IGetAuthorizationServerMetadataUseCaseErrors];

export interface IGetAuthorizationServerMetadataUseCase {
    execute(
        request: OAuthIssuer.Request
    ): Promise<Result<AuthorizationServerMetadata, UseCaseError>>;
}

/** What `/.well-known/oauth-authorization-server` serves: where every endpoint is, what they support. */
export const GetAuthorizationServerMetadataUseCase =
    createAbstraction<IGetAuthorizationServerMetadataUseCase>(
        "OAuth/GetAuthorizationServerMetadataUseCase"
    );

export namespace GetAuthorizationServerMetadataUseCase {
    export type Interface = IGetAuthorizationServerMetadataUseCase;
    export type Error = UseCaseError;
    export type Metadata = AuthorizationServerMetadata;
}
