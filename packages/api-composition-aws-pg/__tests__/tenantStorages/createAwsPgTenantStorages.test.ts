import { describe, expect, it } from "vitest";
import type { Knex } from "knex";
import { Container } from "@webiny/di";
import { BuildParamsFeature } from "@webiny/api-core/features/buildParams/feature.js";
import { InputType } from "@webiny/api-kernel-core";
import { TenantStorageBackend } from "@webiny/api-core/features/tenancy/TenantStorages/index.js";
import { KnexClient, SqlSchemaSetupRunner } from "@webiny/api-core-sql";
import { createAwsPgTenantStorages, SqlSchemaSetupConnection } from "~/index.js";

/** `WEBINY_TENANT_STORAGES` as the deploy sets it, for the given storages. */
const envWith = (storages: Array<Record<string, unknown>>, env: Record<string, string> = {}) => ({
    ...env,
    WEBINY_TENANT_STORAGES: JSON.stringify(storages)
});

const storage = (id: string, extra: Record<string, unknown> = {}) => ({
    id,
    label: `Storage ${id}`,
    type: "postgres",
    connection: {
        WEBINY_PG_HOST: `${id}-proxy.example.com`,
        WEBINY_PG_WRITER_HOST: `${id}-writer.example.com`,
        WEBINY_PG_USER: "webiny",
        WEBINY_PG_DATABASE: "webiny",
        WEBINY_PG_SECRET_ARN: `arn:aws:secretsmanager:eu-central-1:000000000000:secret:${id}`
    },
    ...extra
});

const poolMaxOf = (knex: Knex) => (knex.client.config as { pool: { max: number } }).pool.max;

describe("createAwsPgTenantStorages", () => {
    it("registers each declared storage, its schema setup and the schema-setup event, once", async () => {
        const root = new Container();
        BuildParamsFeature.register(root);
        await createAwsPgTenantStorages({
            env: envWith([storage("aws-a"), storage("aws-b", { retired: true })])
        }).register(root);

        const backends = root.resolveAll(TenantStorageBackend);
        expect(backends.map(backend => [backend.id, backend.type, backend.retired])).toEqual([
            ["aws-a", "postgres", false],
            ["aws-b", "postgres", true]
        ]);
        expect(root.resolveAll(SqlSchemaSetupRunner).map(runner => runner.storage)).toEqual([
            "aws-a",
            "aws-b"
        ]);
        expect(root.resolveAll(SqlSchemaSetupConnection).map(item => item.storage)).toEqual([
            "aws-a",
            "aws-b"
        ]);
        // The schema-setup event, once for both storages.
        expect(root.resolveAll(InputType)).toHaveLength(1);
        expect(backends[1].label).toBe("Storage aws-b");
    });

    it("makes the storage whose entry has `default` the default one", async () => {
        const root = new Container();
        BuildParamsFeature.register(root);
        await createAwsPgTenantStorages({
            env: envWith([storage("flag-a"), storage("flag-b", { default: true })])
        }).register(root);

        const backends = root.resolveAll(TenantStorageBackend);
        expect(backends.map(backend => [backend.id, backend.isDefault])).toEqual([
            ["flag-a", false],
            ["flag-b", true]
        ]);
    });

    it("gives every storage the function's pool size, unless it sets its own", async () => {
        const connections: Record<string, Knex> = {};
        const root = new Container();
        BuildParamsFeature.register(root);
        await createAwsPgTenantStorages({
            env: envWith(
                [
                    storage("pool-a"),
                    storage("pool-b", {
                        connection: { ...storage("pool-b").connection, WEBINY_PG_POOL_MAX: "4" }
                    })
                ],
                { WEBINY_PG_POOL_MAX: "16" }
            ),
            connectSetup: entry => {
                throw new Error(`No setup connection expected for ${entry.id}.`);
            }
        }).register(root);

        // The API's pools: one per storage, built on its first use.
        for (const backend of root.resolveAll(TenantStorageBackend)) {
            const scope = root.createChildContainer();
            await backend.registerScope(scope);
            connections[backend.id] = scope.resolve(KnexClient).client;
        }
        expect(poolMaxOf(connections["pool-a"])).toBe(16);
        expect(poolMaxOf(connections["pool-b"])).toBe(4);
    });

    it("sets each storage up on a connection of its own, and waits for its proxy", async () => {
        const root = new Container();
        BuildParamsFeature.register(root);
        await createAwsPgTenantStorages({ env: envWith([storage("setup-a")]) }).register(root);

        const [connection] = root.resolveAll(SqlSchemaSetupConnection);
        expect(connection.storage).toBe("setup-a");
        // The API goes through the proxy, the setup to the writer: the setup waits for the proxy.
        expect(connection.openApi).toBeDefined();
        const writer = connection.open();
        await writer.destroy();
    });

    it("registers nothing without declared storages", async () => {
        const root = new Container();
        BuildParamsFeature.register(root);
        await createAwsPgTenantStorages({ env: {} }).register(root);
        expect(root.resolveAll(TenantStorageBackend)).toEqual([]);
        expect(root.resolveAll(SqlSchemaSetupConnection)).toEqual([]);
    });

    it("refuses a storage that isn't Postgres", async () => {
        const root = new Container();
        BuildParamsFeature.register(root);
        await expect(
            createAwsPgTenantStorages({
                env: envWith([storage("other", { type: "dynamodb" })])
            }).register(root)
        ).rejects.toThrow(
            /of type "dynamodb"; the API on AWS runs extra storages on Postgres only/
        );
    });
});
