import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { Profile } from "~/domain/Profile.js";
import type { CredentialStoreError } from "~/domain/errors.js";
import type { LoginRequiredError } from "~/domain/errors.js";
import type { NetworkError } from "~/domain/errors.js";
import type { OAuthServerError } from "~/domain/errors.js";
import type { ProfileLockedError } from "~/domain/errors.js";

type AccessTokenError =
    | LoginRequiredError
    | NetworkError
    | OAuthServerError
    | CredentialStoreError
    | ProfileLockedError;

/**
 * A usable access token for a profile. It refreshes ahead of expiry, under the profile's lock, and
 * writes the rotated refresh token back before anyone else can use the old one. When the grant
 * has ended, the profile's tokens are deleted and the error says how to log in again.
 */
export interface IAccessTokenProvider {
    get(profile: Profile): Promise<Result<string, AccessTokenError>>;
}

export const AccessTokenProvider =
    createAbstraction<IAccessTokenProvider>("Ctl/AccessTokenProvider");

export namespace AccessTokenProvider {
    export type Interface = IAccessTokenProvider;
    export type Error = AccessTokenError;
}
