import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { TenantScope } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import type { Tenant } from "@webiny/api-core/types/tenancy.js";
import type { AccountExistsError } from "~/api/domain/errors.js";
import type { CredentialsPersistenceError } from "~/api/domain/errors.js";
import type { LoginIndexProgress } from "~/api/domain/LoginIndexProgress.js";
import type { StorageCredential } from "~/api/storage/credentials/index.js";

export interface ILoginEmailsRepository {
    /* The tenant whose user signs in with the email, or `null`. */
    getTenantId(email: string): Promise<Result<string | null, CredentialsPersistenceError>>;
    /*
     * Takes a free email for a user that is about to be created, in one conditional write. `false`
     * when it's taken, by the same tenant too. Ends by itself if it's never claimed.
     */
    reserve(email: string, tenantId: string): Promise<Result<boolean, CredentialsPersistenceError>>;
    /*
     * Takes an email that is free or the tenant's already, for a login that is about to be saved.
     * `false` when it's another's. A free one ends by itself if it's never claimed.
     */
    hold(email: string, tenantId: string): Promise<Result<boolean, CredentialsPersistenceError>>;
    /* Takes an email that is free or the tenant's already, for good. `false` when it's another's. */
    claim(email: string, tenantId: string): Promise<Result<boolean, CredentialsPersistenceError>>;
    /* Frees the email, unless it's another tenant's. */
    release(email: string, tenantId: string): Promise<Result<true, CredentialsPersistenceError>>;
    /*
     * `false` when it was noted a while ago already, in any process. The note ends by itself, so a run
     * that failed is started again.
     */
    noteIndexingStarted(): Promise<Result<boolean, CredentialsPersistenceError>>;
    /* How far the storages' existing logins were added to the map. */
    getIndexProgress(): Promise<Result<LoginIndexProgress, CredentialsPersistenceError>>;
    /* `after` is the last user of the storage whose login was added. */
    saveIndexPlace(
        storageId: string,
        after: string
    ): Promise<Result<true, CredentialsPersistenceError>>;
    /* All of the storage's logins were added. */
    markIndexed(storageId: string): Promise<Result<true, CredentialsPersistenceError>>;
}

/*
 * Root's map from a login's email to its tenant, whatever storage the tenant runs on. It holds nothing
 * else: the login itself is on the tenant's storage.
 */
export const LoginEmailsRepository = createAbstraction<ILoginEmailsRepository>(
    "SelfHostedAuth/LoginEmailsRepository"
);

export namespace LoginEmailsRepository {
    export type Interface = ILoginEmailsRepository;
}

export interface IIndexLoginsParams {
    shouldPause: () => boolean;
    /* Only the logins of this storage, and of the ones that go before it. All storages by default. */
    upTo?: string;
}

export type IndexedLogins = "finished" | "paused";

export interface IExistingLoginsIndexer {
    /*
     * Adds the logins of every storage that wasn't added yet, from where the last run stopped. Asks
     * `shouldPause` before each page. Can take minutes, so only a background task calls it. Two runs at
     * the same time do no harm.
     */
    index(params: IIndexLoginsParams): Promise<Result<IndexedLogins, CredentialsPersistenceError>>;
}

/* Adds all logins from before root's map of emails to it, once per storage. */
export const ExistingLoginsIndexer = createAbstraction<IExistingLoginsIndexer>(
    "SelfHostedAuth/ExistingLoginsIndexer"
);

export namespace ExistingLoginsIndexer {
    export type Interface = IExistingLoginsIndexer;
    export type Params = IIndexLoginsParams;
    export type Indexed = IndexedLogins;
}

export const ADD_EXISTING_LOGINS_TASK = "selfHostedAuthAddExistingLogins";

export interface IExistingLoginsTaskStarter {
    /* Does nothing when every storage's logins were added, or when a run started a while ago. */
    ensureStarted(): Promise<void>;
}

/* Starts the background task that runs `ExistingLoginsIndexer`. */
export const ExistingLoginsTaskStarter = createAbstraction<IExistingLoginsTaskStarter>(
    "SelfHostedAuth/ExistingLoginsTaskStarter"
);

export namespace ExistingLoginsTaskStarter {
    export type Interface = IExistingLoginsTaskStarter;
}

export interface IExistingLoginFinder {
    /*
     * Adds the email to root's map if a storage whose logins weren't all added has a login with it, and
     * starts the task that adds the others. Costs one read when all of them were added. Fails when a
     * storage that can have the login didn't answer.
     */
    addToMap(email: string): Promise<Result<true, CredentialsPersistenceError>>;
}

/* Finds one login from before root's map of emails, so nobody waits until all of them are in it. */
export const ExistingLoginFinder = createAbstraction<IExistingLoginFinder>(
    "SelfHostedAuth/ExistingLoginFinder"
);

export namespace ExistingLoginFinder {
    export type Interface = IExistingLoginFinder;
}

export interface ILogin {
    tenant: Tenant;
    credential: StorageCredential;
}

export interface ILoginDirectory {
    /* The login of an email in any tenant, from the storage the tenant runs on now, or `null`. */
    find(email: string): Promise<Result<ILogin | null, CredentialsPersistenceError>>;
    /* Runs `cb` in the scope of the login's tenant, a disabled one too. */
    inTenantOf<T>(login: ILogin, cb: (scope: TenantScope.Interface) => Promise<T>): Promise<T>;
    /* Takes a free email for a user the current tenant is about to create. */
    reserve(email: string): Promise<Result<true, AccountExistsError | CredentialsPersistenceError>>;
    /*
     * Takes an email that is free or the current tenant's already, before a login with it is saved. A
     * free one is only kept for a few minutes, until it's claimed.
     */
    hold(email: string): Promise<Result<true, AccountExistsError | CredentialsPersistenceError>>;
    /* Keeps the email for good, once the current tenant's login with it is saved. */
    claim(email: string): Promise<Result<true, AccountExistsError | CredentialsPersistenceError>>;
    /* Frees an email of the current tenant. */
    release(email: string): Promise<Result<true, CredentialsPersistenceError>>;
}

/*
 * Finds a login when only its email is known, as when somebody signs in, and keeps an email from being
 * used by two tenants, also on different storages. `CredentialsRepository` has the logins of the
 * current storage only.
 */
export const LoginDirectory = createAbstraction<ILoginDirectory>("SelfHostedAuth/LoginDirectory");

export namespace LoginDirectory {
    export type Interface = ILoginDirectory;
    export type Login = ILogin;
}
