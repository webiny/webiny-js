import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { Credentials } from "~/domain/Credentials.js";
import type { CredentialStoreKind } from "~/domain/Profile.js";
import type { Profile } from "~/domain/Profile.js";
import type { CredentialStoreError } from "~/domain/errors.js";

/** One secret in the OS keychain, as `@napi-rs/keyring`'s `AsyncEntry` exposes it. */
export interface KeyringEntry {
    getPassword(): Promise<string | null | undefined>;
    setPassword(password: string): Promise<void>;
    deletePassword(): Promise<boolean>;
}

/**
 * The OS keychain library, loaded only when credentials are read or written. `null` when it can't
 * load on this machine, e.g. no prebuilt binary for the platform.
 */
export interface IKeyringModule {
    load(): Promise<((service: string, account: string) => KeyringEntry) | null>;
}

export const KeyringModule = createAbstraction<IKeyringModule>("Ctl/KeyringModule");

export namespace KeyringModule {
    export type Interface = IKeyringModule;
    export type Entry = KeyringEntry;
}

/** One place serialized credentials can be kept, by profile name. */
export interface ICredentialBackend {
    readonly kind: CredentialStoreKind;
    read(profile: string): Promise<Result<string | null, CredentialStoreError>>;
    write(profile: string, value: string): Promise<Result<void, CredentialStoreError>>;
    remove(profile: string): Promise<Result<void, CredentialStoreError>>;
}

export const KeychainCredentials = createAbstraction<ICredentialBackend>("Ctl/KeychainCredentials");

export namespace KeychainCredentials {
    export type Interface = ICredentialBackend;
}

export const FileCredentials = createAbstraction<ICredentialBackend>("Ctl/FileCredentials");

export namespace FileCredentials {
    export type Interface = ICredentialBackend;
}

/**
 * Where a profile's tokens are kept: the OS keychain, or a file only the user can read (0600) when
 * there's no keychain. `$WEBINYCTL_CREDENTIAL_STORE=file|keychain` forces one.
 */
export interface ICredentialStore {
    // `null` when the profile has no credentials (logged out).
    get(profile: Profile): Promise<Result<Credentials | null, CredentialStoreError>>;
    // A new login: kept in the keychain when there is one. Returns where they went.
    saveNew(
        profile: string,
        credentials: Credentials
    ): Promise<Result<CredentialStoreKind, CredentialStoreError>>;
    // Rotated tokens: kept where the profile's tokens already are.
    replace(
        profile: Profile,
        credentials: Credentials
    ): Promise<Result<void, CredentialStoreError>>;
    // From every store, so nothing is left behind.
    delete(profile: string): Promise<Result<void, CredentialStoreError>>;
}

export const CredentialStore = createAbstraction<ICredentialStore>("Ctl/CredentialStore");

export namespace CredentialStore {
    export type Interface = ICredentialStore;
}
