import { describe, expect, it } from "vitest";
import knexLib, { type Knex } from "knex";
import { Container } from "@webiny/di";
import { TenantStorageBackend } from "@webiny/api-core/features/tenancy/TenantStorages/index.js";
import { SqlSchemaConfig } from "@webiny/api-core-sql";
import { createPgTenantStorages, TENANT_STORAGES_ENV } from "~/index.js";

const entry = (id: string, connection: Record<string, string> = {}, extra = {}) => ({
    id,
    label: `Label ${id}`,
    type: "postgres",
    connection: { WEBINY_PG_HOST: `${id}.internal`, WEBINY_PG_PORT: "5432", ...connection },
    ...extra
});

const envWith = (entries: unknown) => ({ [TENANT_STORAGES_ENV]: JSON.stringify(entries) });

/** Records each storage's connection settings instead of connecting. */
const recordConnections = () => {
    const connections: Record<string, string>[] = [];
    const connect = (connection: Record<string, string>): Knex => {
        connections.push(connection);
        return knexLib({ client: "pg", connection: {} });
    };
    return { connections, connect };
};

describe("createPgTenantStorages", () => {
    it("builds each declared storage on its own connection, from WEBINY_TENANT_STORAGES", async () => {
        const { connections, connect } = recordConnections();
        const storages = createPgTenantStorages({
            ids: ["pg-eu", "pg-us"],
            env: envWith([
                entry("pg-eu"),
                entry("pg-us", { WEBINY_PG_SSL: "true" }, { retired: true })
            ]),
            connect
        });

        expect(storages.map(storage => storage.id)).toEqual(["pg-eu", "pg-us"]);
        // Only the storage's own settings: the default storage's WEBINY_PG_* never fill in.
        expect(connections).toEqual([
            { WEBINY_PG_HOST: "pg-eu.internal", WEBINY_PG_PORT: "5432" },
            { WEBINY_PG_HOST: "pg-us.internal", WEBINY_PG_PORT: "5432", WEBINY_PG_SSL: "true" }
        ]);

        // Each registers as an extra storage, with its label and whether it's retired.
        const container = new Container();
        storages.forEach(storage => storage.register(container));
        const backends = container.resolveAll(TenantStorageBackend);
        expect(
            backends.map(backend => ({
                id: backend.id,
                label: backend.label,
                retired: backend.retired
            }))
        ).toEqual([
            { id: "pg-eu", label: "Label pg-eu", retired: false },
            { id: "pg-us", label: "Label pg-us", retired: true }
        ]);

        await Promise.all(storages.map(storage => storage.knex.destroy()));
    });

    it("makes the storage whose entry has `default` the default one", async () => {
        const { connect } = recordConnections();
        const storages = createPgTenantStorages({
            ids: ["main", "eu"],
            defaultId: "main",
            env: envWith([
                entry("main", {}, { default: true }),
                entry("eu", {}, { default: false })
            ]),
            connect
        });
        expect(storages.map(storage => [storage.id, storage.isDefault])).toEqual([
            ["main", true],
            ["eu", false]
        ]);

        const container = new Container();
        storages.forEach(storage => storage.register(container));
        const backends = container.resolveAll(TenantStorageBackend);
        expect(backends.map(backend => [backend.id, backend.isDefault])).toEqual([
            ["main", true],
            ["eu", false]
        ]);

        await Promise.all(storages.map(storage => storage.knex.destroy()));
    });

    it.each([
        ["marks another storage", "main", ["eu"], 'built with storage "main"', 'marks "eu"'],
        ["marks no storage", "main", [], 'built with storage "main"', "marks none"],
        [
            "marks two storages",
            "main",
            ["main", "eu"],
            'built with storage "main"',
            'marks "main", "eu"'
        ],
        [
            "marks a storage, and the build has a main one",
            undefined,
            ["eu"],
            "built with the main storage",
            'marks "eu"'
        ]
    ])("stops the API when the env %s", (_, defaultId, marked, built, env) => {
        const { connections, connect } = recordConnections();
        const start = () =>
            createPgTenantStorages({
                ids: ["main", "eu"],
                defaultId,
                env: envWith(
                    ["main", "eu"].map(id => entry(id, {}, { default: marked.includes(id) }))
                ),
                connect
            });
        expect(start).toThrow(built);
        expect(start).toThrow(`${TENANT_STORAGES_ENV} ${env} with \`default\``);
        // Nothing connects before the two agree.
        expect(connections).toEqual([]);
    });

    it("refuses a `default` that isn't a boolean", () => {
        expect(() =>
            createPgTenantStorages({
                ids: ["main"],
                env: envWith([entry("main", {}, { default: "true" })])
            })
        ).toThrow(`${TENANT_STORAGES_ENV}[0] must have`);
    });

    it.each([
        [undefined, false],
        [true, true]
    ])(
        "with schemaManaged %s, starts with the schema managed: %s",
        async (schemaManaged, managed) => {
            const { connect } = recordConnections();
            const storages = createPgTenantStorages({
                ids: ["main"],
                defaultId: "main",
                env: envWith([entry("main", {}, { default: true })]),
                connect,
                schemaManaged
            });
            const container = new Container();
            storages.forEach(storage => storage.register(container));
            expect(container.resolve(SqlSchemaConfig).isManaged()).toBe(managed);

            await Promise.all(storages.map(storage => storage.knex.destroy()));
        }
    );

    it("builds none when nothing is declared", () => {
        expect(createPgTenantStorages({ ids: [], env: {} })).toEqual([]);
    });

    it("stops the API when a declared storage has no connection", () => {
        expect(() => createPgTenantStorages({ ids: ["pg-eu"], env: {} })).toThrow(
            `Storage "pg-eu" is declared in webiny.config, but ${TENANT_STORAGES_ENV} has no connection for it.`
        );
    });

    it("refuses a storage the build doesn't declare", () => {
        const { connect } = recordConnections();
        expect(() =>
            createPgTenantStorages({ ids: [], env: envWith([entry("pg-eu")]), connect })
        ).toThrow(
            `${TENANT_STORAGES_ENV} has storage "pg-eu", which webiny.config doesn't declare.`
        );
    });

    it("refuses a storage that isn't Postgres", () => {
        const { connect } = recordConnections();
        expect(() =>
            createPgTenantStorages({
                ids: ["ddb"],
                env: envWith([{ ...entry("ddb"), type: "dynamodb" }]),
                connect
            })
        ).toThrow('Storage "ddb" in WEBINY_TENANT_STORAGES is of type "dynamodb"');
    });

    it.each([
        ["not JSON", "{", "isn't valid JSON"],
        ["not a list", JSON.stringify({ id: "x" }), "must be a JSON list of storages"],
        [
            "an entry without a connection",
            JSON.stringify([{ id: "x", label: "X", type: "postgres" }]),
            `${TENANT_STORAGES_ENV}[0] must have`
        ]
    ])("refuses a value that is %s", (_, value, message) => {
        expect(() =>
            createPgTenantStorages({ ids: ["x"], env: { [TENANT_STORAGES_ENV]: value } })
        ).toThrow(message);
    });
});
