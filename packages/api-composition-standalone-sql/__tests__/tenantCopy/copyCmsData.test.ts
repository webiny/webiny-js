import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { cmsCopyProbe } from "../../../api-composition-aws-ddb/__tests__/tenantCopy/contract/cmsCopyProbe.js";
import type { CmsCopyBackend } from "../../../api-composition-aws-ddb/__tests__/tenantCopy/contract/CmsCopyBackend.js";
import { describeCmsCopyContract } from "../../../api-composition-aws-ddb/__tests__/tenantCopy/contract/describeCmsCopyContract.js";
import { createMultiStorageServer } from "../createMultiStorageServer.js";
import { installAndLogIn } from "../installAndLogIn.js";

const PG_2 = "pg-2";
const PROBE = `mutation Probe($action: String!, $args: JSON!) {
    copyProbe(action: $action, args: $args)
}`;

const start = async (defaultStorage: "pglite" | "sqlite"): Promise<CmsCopyBackend> => {
    const server = await createMultiStorageServer({
        defaultStorage,
        extraStorages: [PG_2],
        extensions: [cmsCopyProbe]
    });
    const token = await installAndLogIn(server);

    return {
        graphql: async (query, variables) => {
            const { body } = await server.graphql(query, variables, { token });
            if (body.errors) {
                throw new Error(JSON.stringify(body.errors));
            }
            return body.data;
        },
        source: "default",
        target: PG_2,
        knex: server.connections[PG_2],
        close: server.close
    };
};

describeCmsCopyContract("Postgres to Postgres", () => start("pglite"));

describe("the statements of a copy to Postgres", () => {
    it("reads a model's scope once per call, and replaces a batch of many models at once", async () => {
        const backend = await start("pglite");
        const tenant = "counted";
        await backend.graphql(PROBE, {
            action: "createTenant",
            args: { tenant, storage: "default" }
        });
        await backend.graphql(PROBE, { action: "write", args: { tenant } });

        const statements: string[] = [];
        backend.knex.on("query", ({ sql }: { sql: string }) => statements.push(sql));
        const copy = async (batchSize: number) => {
            statements.length = 0;
            const args = { tenant, source: "default", target: PG_2, batchSize };
            await backend.graphql(PROBE, { action: "copy", args });
            const count = (pattern: RegExp) => statements.filter(sql => pattern.test(sql)).length;
            return {
                deletes: count(/^DELETE FROM "webiny_cms_entries" .*unnest/s),
                inserts: count(/^insert into "webiny_cms_entries"/),
                scopeReads: count(/^SELECT scope_id, .* FROM "webiny_cms_scopes" .* FOR UPDATE/)
            };
        };

        const together = await copy(50);
        const scopes = await backend.knex("webiny_cms_scopes").where({ tenant });
        expect(scopes.length).toBeGreaterThan(1);
        expect(together).toEqual({ deletes: 1, inserts: 1, scopeReads: scopes.length });

        const oneByOne = await copy(1);
        expect(oneByOne.deletes).toBeGreaterThan(scopes.length);
        expect(oneByOne.scopeReads).toBe(scopes.length);
        await backend.close();
    });
});

describe("copying a tenant's CMS data from SQLite", () => {
    it("is refused before anything is written", async () => {
        const backend = await start("sqlite");
        const createTenant = { tenant: "on-sqlite", storage: "default" };
        const copy = { tenant: "on-sqlite", source: "default", target: PG_2 };

        await backend.graphql(PROBE, { action: "createTenant", args: createTenant });
        await expect(backend.graphql(PROBE, { action: "copy", args: copy })).rejects.toThrow(
            "it can't export content model groups, content models, content entries"
        );
        await backend.close();
    });
});
