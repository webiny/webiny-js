/**
 * Webiny API handler for the standalone Node server transport on a SQL storage.
 *
 * Thin variant over the transport base (@webiny/api-composition-standalone): takes the storage
 * (`createSqliteStorage` from @webiny/api-storage-sqlite, or `createPgStorage` from
 * @webiny/api-storage-pg, each built from its connection). The identity provider comes from the
 * project's extensions (`<SelfHostedAuth />` with `<SelfHostedAuthSql />`, Okta, ...), like every
 * other module, so this package knows none of them.
 *
 * Tenant storages (`storages`) are SQL storages built with an `id`: only the tenants whose
 * `settings.storage` names one run on it. Root and the tenant registry are on the default storage:
 * `storage`, or, in a project without a main storage, the tenant storage that says it is the default.
 *
 * At start, before the server accepts a request, it runs every storage's schema setup
 * (`runSqlSchemaSetups`) on a container built the way a scope on that storage is, so the storage
 * and the modules among the project's extensions set up theirs. Then each storage is
 * schema-managed: no request checks for or creates tables. Last, it checks that the default storage
 * is still the one the root tenant is on (`DefaultStorageCheck`).
 */
import {
    attachSqlConnectionErrorHandlers,
    runSqlSchemaSetups,
    SqlStorages
} from "@webiny/api-core-sql";
import type { SqlStorage } from "@webiny/api-core-sql";
import { ApiRequestRegistration, getRootRequestContainer } from "@webiny/api-composition-core";
import {
    createWebinyApiHandler as createBaseHandler,
    type CreateWebinyApiHandlerConfig as BaseConfig
} from "@webiny/api-composition-standalone";
import { DefaultStorageCheck } from "./defaultStorage/DefaultStorageCheck.js";

export type CreateSqlApiHandlerConfig = Pick<BaseConfig, "extensions"> & {
    /**
     * The project's main storage, built from its connection: the default storage, root's. Left out
     * when one of `storages` is the default one.
     */
    storage?: SqlStorage;
    /**
     * The tenant storages, each built with its own `id` (`createPgStorage`, `createSqliteStorage`).
     * A tenant runs on one when its `settings.storage` names it. Without a main storage, one of them
     * is the default (`isDefault`).
     */
    storages?: SqlStorage[];
};

export function createSqlApiHandler(config: CreateSqlApiHandlerConfig) {
    return createBaseHandler({
        extensions: config.extensions,
        registerRootStorage: async container => {
            /*
             * In the root, once per process: the default storage (the connection and its settings,
             * its `RequestStorage` and its schema setup runner) and each other storage (its backend
             * and its runner).
             */
            const storages = SqlStorages.from(config);
            for (const storage of storages.inRegistrationOrder()) {
                storage.register(container);
            }
            /*
             * Each storage's connections get their connection type's error handlers, from the
             * extensions, read in the root's throwaway container with a request's registration
             * (which the CORS allowed headers share). Before the schema setup below, which is the
             * first thing that queries the databases, so its connection errors reach them too.
             */
            const { container: requestContainer, registrationError } =
                await getRootRequestContainer(container);
            attachSqlConnectionErrorHandlers({
                root: container,
                requestContainer,
                registrationError
            });
            /*
             * Before the server takes traffic: `root` runs before the server is handed back to
             * listen. Each storage's setup container is built as a scope on that storage is
             * (`ApiRequestRegistration`), with the project's extensions, so their schema setup
             * steps (the login tables of `<SelfHostedAuthSql />`) run. Building it also registers
             * every extension once, so one that cannot start (a missing secret) stops the server
             * here, as does a missing module or a database that's down.
             */
            await runSqlSchemaSetups({
                root: container,
                request: container.resolve(ApiRequestRegistration)
            });
            // Before anything reads or writes root's data on the default storage.
            await DefaultStorageCheck.of(storages).assertUnchanged();
        }
    });
}
