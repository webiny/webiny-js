import { afterEach, describe, expect, it } from "vitest";
import knexLib, { type Knex } from "knex";
import { Container } from "@webiny/di";
import { createAbstraction } from "@webiny/feature/api";
import { BuildParam } from "@webiny/api-core/features/buildParams/index.js";
import { BuildParamsFeature } from "@webiny/api-core/features/buildParams/feature.js";
import {
    type SqlConnectionErrorHandler,
    SqlConnectionErrorHandlers,
    SqlConnectionType,
    SqlConnectionTypeBuildParam
} from "@webiny/api-core-sql";
import { getPgConnectionErrorHandlers, TENANT_STORAGES_ENV } from "@webiny/api-storage-pg";
import { ApiRequestRegistration } from "@webiny/api-composition-core";
import { createAwsPgTenantStorages, SqlSchemaSetupConnection } from "~/index.js";
import { storageConfig } from "~/storageConfig.js";

/**
 * On AWS, each storage's connections ask only the handlers of its own connection type: the API's
 * connection of the default storage and of each extra storage, and each one's schema-setup
 * connection (and the one the setup waits on), which belong to the same storage. Two made-up
 * connection types stand in for two providers' (their packages register theirs the same way).
 *
 * The types and handlers come from extensions, which register with a request's services, never in
 * the root: the storages' connections get them after the storages register, from the root's
 * throwaway container with a request's registration.
 */

const AlphaHandler = createAbstraction<SqlConnectionErrorHandler.Interface>("Test/AlphaHandler");
const BetaHandler = createAbstraction<SqlConnectionErrorHandler.Interface>("Test/BetaHandler");

const alpha: SqlConnectionErrorHandler.Interface = { handle: () => undefined };
const beta: SqlConnectionErrorHandler.Interface = { handle: () => undefined };

const TENANT = "beta-1";

/*
 * The API's root before its storage registers: its build params, and its request registration,
 * which registers the extensions (here: the two types and their handlers) in the container it gets.
 */
const apiRoot = (types: { alpha?: boolean } = { alpha: true }) => {
    const container = new Container();
    BuildParamsFeature.register(container);
    container.registerInstance(BuildParam, {
        key: SqlConnectionTypeBuildParam.forStorage().key,
        value: types.alpha ? "alpha" : "gamma"
    });
    container.registerInstance(BuildParam, {
        key: SqlConnectionTypeBuildParam.forStorage(TENANT).key,
        value: "beta"
    });
    const registeredIn: Container[] = [];
    container.registerInstance(ApiRequestRegistration, {
        async register(request) {
            registeredIn.push(request);
            request.registerInstance(SqlConnectionType, {
                name: "alpha",
                getErrorHandlerAbstraction: () => AlphaHandler
            });
            request.registerInstance(SqlConnectionType, {
                name: "beta",
                getErrorHandlerAbstraction: () => BetaHandler
            });
            request.registerInstance(AlphaHandler, alpha);
            request.registerInstance(BetaHandler, beta);
        }
    });
    return { container, registeredIn };
};

const tenantStorages = (tenantKnex: Knex) => {
    return createAwsPgTenantStorages({
        env: {
            [TENANT_STORAGES_ENV]: JSON.stringify([
                {
                    id: TENANT,
                    label: "Beta 1",
                    type: "postgres",
                    connection: { WEBINY_PG_HOST: "127.0.0.1" }
                }
            ])
        },
        connect: () => tenantKnex,
        connectSetup: unusedKnex
    });
};

const knexes: Knex[] = [];

afterEach(async () => {
    for (const knex of knexes.splice(0)) {
        await knex.destroy();
    }
});

/* A connection that is never used: only the handlers it was given are read. */
const unusedKnex = (): Knex => {
    const knex = knexLib({
        client: "pg",
        version: "18.0",
        connection: { host: "127.0.0.1", port: 1, user: "nobody", database: "postgres" },
        pool: { min: 0, max: 1 }
    });
    knexes.push(knex);
    return knex;
};

const handlersOf = (knex: Knex) => getPgConnectionErrorHandlers(knex);

describe("connection error handlers on AWS", () => {
    it("give each storage's API and schema-setup connections only its own type's handlers", async () => {
        const { container, registeredIn } = apiRoot();
        const apiKnex = unusedKnex();
        const tenantKnex = unusedKnex();

        await storageConfig({
            extensions: () => [],
            knex: apiKnex,
            createSetupKnex: unusedKnex,
            tenantStorages: tenantStorages(tenantKnex)
        }).registerRootStorage(container);

        // The tenant storages and the default storage each run the step: a request's services
        // were registered once, in one throwaway child of the root.
        expect(registeredIn).toHaveLength(1);
        expect(registeredIn[0]).not.toBe(container);
        expect(container.resolveAll(SqlConnectionType)).toEqual([]);

        const ALPHA = { storage: "default", handlers: SqlConnectionErrorHandlers.from([alpha]) };
        const BETA = { storage: TENANT, handlers: SqlConnectionErrorHandlers.from([beta]) };
        expect(handlersOf(apiKnex)).toEqual(ALPHA);
        expect(handlersOf(tenantKnex)).toEqual(BETA);

        const setups = container.resolveAll(SqlSchemaSetupConnection);
        const setupOf = (storage: string) => {
            return setups.find(setup => (setup.storage ?? "default") === storage)!;
        };
        expect(handlersOf(setupOf("default").open())).toEqual(ALPHA);
        expect(handlersOf(setupOf(TENANT).open())).toEqual(BETA);
    });

    it("give the connection the setup waits on its storage's handlers too", async () => {
        const { container } = apiRoot();
        const apiKnex = unusedKnex();
        const waitedOn = unusedKnex();

        await storageConfig({
            extensions: () => [],
            knex: apiKnex,
            createSetupKnex: unusedKnex,
            createApiKnex: () => waitedOn
        }).registerRootStorage(container);

        const [setup] = container.resolveAll(SqlSchemaSetupConnection);
        expect(handlersOf(setup.openApi!())).toEqual({
            storage: "default",
            handlers: SqlConnectionErrorHandlers.from([alpha])
        });
    });

    it("give the tenant storages theirs next to a default storage that isn't Postgres", async () => {
        // A DynamoDB default: only the tenant storages register a Postgres connection.
        const { container } = apiRoot();
        const tenantKnex = unusedKnex();

        await tenantStorages(tenantKnex).register(container);

        expect(handlersOf(tenantKnex)).toEqual({
            storage: TENANT,
            handlers: SqlConnectionErrorHandlers.from([beta])
        });
    });

    it("stop the API at start when a storage's type isn't registered", async () => {
        const { container } = apiRoot({ alpha: false });

        await expect(
            storageConfig({
                extensions: () => [],
                knex: unusedKnex(),
                createSetupKnex: unusedKnex
            }).registerRootStorage(container)
        ).rejects.toThrow(
            /^Storage "default" uses the SQL connection type "gamma" \(build param "SqlConnectionType\/default"\), but no connection type of that name is registered\. The API extension that adds the storage registers it: check that it is in webiny.config and the API was built with it\.$/
        );
    });
});
