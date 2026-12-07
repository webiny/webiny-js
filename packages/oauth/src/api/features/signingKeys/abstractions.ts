import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { PublicSigningJwk } from "~/api/domain/types.js";
import type { SigningKey } from "~/api/domain/types.js";
import type { InvalidSigningKeyError } from "~/api/domain/errors.js";
import type { OAuthPersistenceError } from "~/api/domain/errors.js";

export interface ISigningKeyRepositoryErrors {
    persistence: OAuthPersistenceError;
}

type RepositoryError = ISigningKeyRepositoryErrors[keyof ISigningKeyRepositoryErrors];

/**
 * The stored signing keys, in the scope it is resolved in (root's: see `SigningKeys`). The private
 * key is encrypted with the deployment's encryption key on the way in and decrypted on the way out;
 * nothing else ever sees the stored form.
 */
export interface ISigningKeyRepository {
    // Oldest first.
    list(): Promise<Result<SigningKey[], RepositoryError>>;
    // The public halves only, oldest first. Decrypts nothing.
    listPublic(): Promise<Result<PublicSigningJwk[], RepositoryError>>;
    create(key: SigningKey): Promise<Result<void, RepositoryError>>;
}

export const SigningKeyRepository = createAbstraction<ISigningKeyRepository>(
    "OAuth/SigningKeyRepository"
);

export namespace SigningKeyRepository {
    export type Interface = ISigningKeyRepository;
    export type Error = RepositoryError;
}

export interface ISigningKeysErrors {
    persistence: OAuthPersistenceError;
    invalidKey: InvalidSigningKeyError;
}

type SigningKeysError = ISigningKeysErrors[keyof ISigningKeysErrors];

/**
 * The keys Webiny signs its tokens with. With `WEBINY_OAUTH_SIGNING_KEY` set, that is the only key.
 * Otherwise they are the stored keys, in the root tenant whichever tenant's scope it is used from,
 * and the first call that needs one creates it. Stored keys are kept in `SigningKeysCache` for a
 * few minutes, so tokens and the JWKS don't read them on every request.
 *
 * Every stored key has its own record, under its key id. Two API instances starting at once may
 * each create one; both are published, so a token either signs verifies, and both then sign with
 * the oldest.
 */
export interface ISigningKeys {
    // The key new tokens are signed with.
    getCurrent(): Promise<Result<SigningKey, SigningKeysError>>;
    // Every key a token may have been signed with, for the JWKS.
    listPublic(): Promise<Result<PublicSigningJwk[], SigningKeysError>>;
}

export const SigningKeys = createAbstraction<ISigningKeys>("OAuth/SigningKeys");

export namespace SigningKeys {
    export type Interface = ISigningKeys;
    export type Error = SigningKeysError;
}

/**
 * The stored signing keys, kept for the life of the process for a short while (the JWKS
 * `max-age`), so a key added by rotation is picked up about as soon as verifiers pick it up.
 * Every tenant shares the root tenant's keys, so one process holds one set. `null` is a miss.
 */
export interface ISigningKeysCache {
    getKeys(): SigningKey[] | null;
    // From the full keys when those are cached.
    getPublicKeys(): PublicSigningJwk[] | null;
    setKeys(keys: SigningKey[]): void;
    setPublicKeys(keys: PublicSigningJwk[]): void;
    /*
     * The key the deployment provides (`WEBINY_OAUTH_SIGNING_KEY`), parsed, under the value it was
     * parsed from. It never changes for that value, so it doesn't expire.
     */
    getProvidedKey(value: string): SigningKey | null;
    setProvidedKey(value: string, key: SigningKey): void;
}

export const SigningKeysCache = createAbstraction<ISigningKeysCache>("OAuth/SigningKeysCache");

export namespace SigningKeysCache {
    export type Interface = ISigningKeysCache;
}
