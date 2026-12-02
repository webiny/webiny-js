/**
 * Webiny API handler for the standalone Node server transport on a SQL storage.
 *
 * Thin variant over the transport base (@webiny/api-composition-standalone): takes the storage
 * (`createSqliteStorage` from @webiny/api-storage-sqlite, or `createPgStorage` from
 * @webiny/api-storage-pg, each built from its connection) and adds the self-hosted identity provider
 * (JWT IdP + SQL credential storage) on the storage's connection.
 *
 * Extra storages (`storages`) are SQL storages built with an `id`: only the tenants whose
 * `settings.storage` names one run on it. Root and the tenant registry stay on the default storage.
 *
 * At start, before the server accepts a request, it runs every storage's schema setup
 * (`runSqlSchemaSetups`) on a container built the way a scope on that storage is, so the storage,
 * the login tables and the modules among the project's extensions set up theirs. Then each storage
 * is schema-managed: no request checks for or creates tables. When the config has
 * `<SelfHostedAuth />`, the JWT signing secret is read from `WEBINY_SELF_HOSTED_AUTH_SECRET` at
 * start.
 */
import type { Container } from "@webiny/di";
import { TenantStorageId } from "@webiny/api-core/features/tenancy/TenantStorages/index.js";
import { runSqlSchemaSetups, SqlScopeStorage, type SqlStorage } from "@webiny/api-core-sql";
import { ApiRequestRegistration } from "@webiny/api-composition-core";
import {
    createWebinyApiHandler as createBaseHandler,
    type CreateWebinyApiHandlerConfig as BaseConfig
} from "@webiny/api-composition-standalone";
import { SelfHostedAuthApiFeature } from "@webiny/self-hosted-auth";
import { SELF_HOSTED_AUTH_BUILD_PARAM, isSelfHostedAuthInBuild } from "@webiny/self-hosted-auth";
import { SelfHostedAuthSqlFeature } from "@webiny/self-hosted-auth-sql";
import { readSigningSecret } from "~/readSigningSecret.js";

export type CreateSqlApiHandlerConfig = Pick<BaseConfig, "extensions"> & {
    /** The SQL storage of the API, built from its connection: the default storage, root's. */
    storage: SqlStorage;
    /**
     * Extra storages tenants can be placed on, each built with its own `id` (`createPgStorage`,
     * `createSqliteStorage`). A tenant runs on one when its `settings.storage` names it.
     */
    storages?: SqlStorage[];
};

/*
 * The login storage of a tenant scope: the credentials and reset codes, on the scope's SQL
 * connection and table settings (`KnexClient`, `SqlSchemaConfig`), on whichever SQL storage the
 * tenant runs.
 */
const SelfHostedAuthScopeStorage: SqlScopeStorage.Interface = {
    register(container) {
        SelfHostedAuthSqlFeature.register(container);
    }
};

/*
 * The default storage is the one without an id, each extra one has its own: a mix-up would put root
 * or a tenant on the wrong database, so it stops the server.
 */
const assertStorageIds = (storage: SqlStorage, storages: SqlStorage[]): void => {
    if (!TenantStorageId.from(storage.id).isDefault()) {
        throw new Error(
            `The API's storage is the default storage and takes no id, but it has the id "${storage.id}".`
        );
    }
    const seen = new Set<string>();
    for (const extra of storages) {
        if (TenantStorageId.from(extra.id).isDefault()) {
            throw new Error(
                `An extra storage needs an id of its own: "${TenantStorageId.DEFAULT.toString()}" is the default storage's.`
            );
        }
        if (seen.has(extra.id)) {
            throw new Error(`Two extra storages have the id "${extra.id}".`);
        }
        seen.add(extra.id);
    }
};

/**
 * What the handler puts in the root container, once per process: the default storage (the
 * connection and its settings, its `RequestStorage` and its schema setup runner), each extra storage
 * (its backend and its runner), and, given a signing secret, self-hosted auth: the login storage's
 * part of every SQL storage (`SqlScopeStorage`) and the JWT identity provider. The IdP is in the
 * root so the RequestIdentityLoader (driven by HttpIdentityLoaderDecorator) can resolve it; it only
 * needs the token issuer, and the login use cases it registers resolve the credential storage from
 * the tenant's scope.
 */
export function registerSqlApiRoot(
    container: Container,
    params: { storage: SqlStorage; storages?: SqlStorage[]; signingSecret?: string }
): void {
    const storages = params.storages ?? [];
    assertStorageIds(params.storage, storages);
    params.storage.register(container);
    for (const extra of storages) {
        extra.register(container);
    }
    if (params.signingSecret === undefined) {
        return;
    }
    container.registerInstance(SqlScopeStorage, SelfHostedAuthScopeStorage);
    SelfHostedAuthApiFeature.register(container, { signingSecret: params.signingSecret });
}

export function createSqlApiHandler(config: CreateSqlApiHandlerConfig) {
    const { storage, storages } = config;

    return createBaseHandler({
        extensions: config.extensions,
        registerRootStorage: async (container, { buildParams }) => {
            /*
             * Self-hosted auth only when the config has `<SelfHostedAuth />`. A project on another
             * identity provider (Okta, Auth0) needs no signing secret. When it is in, a missing
             * secret stops the server here, before it takes traffic, not on the first login.
             */
            const selfHostedAuth = isSelfHostedAuthInBuild(
                buildParams.get(SELF_HOSTED_AUTH_BUILD_PARAM)
            );
            const signingSecret = selfHostedAuth ? readSigningSecret(process.env) : undefined;
            registerSqlApiRoot(container, { storage, storages, signingSecret });
            /*
             * Before the server takes traffic: `root` runs before the server is handed back to
             * listen. Each storage's setup container is built as a scope on that storage is
             * (`ApiRequestRegistration`), so the login storage's part adds the login tables. A
             * failure (a missing module, a database that's down) stops the server here.
             */
            await runSqlSchemaSetups({
                root: container,
                request: container.resolve(ApiRequestRegistration)
            });
        }
    });
}
