import { afterAll } from "vitest";
import { beforeAll } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import type { Knex } from "knex";
import { createRegisterExtensionPlugin } from "@webiny/handler";
import { Authorizer } from "@webiny/api-core/features/security/authorization/Authorizer/index.js";
import type { SecurityPermission } from "@webiny/api-core/types/security.js";
import { createAwsPgApiHandler } from "~/index.js";
import { postgresModules } from "./startPglite.js";
import { startPglite } from "./startPglite.js";

const HOUR_MS = 60 * 60_000;

const LIST_CONNECTIONS = /* GraphQL */ `
    query ListConnections {
        websockets {
            listConnections {
                data {
                    connectionId
                }
                error {
                    code
                    message
                }
            }
        }
    }
`;

class WebsocketsAccess implements Authorizer.Interface {
    async authorize(): Promise<SecurityPermission[]> {
        return [{ name: "websockets" }];
    }
}

const grantWebsocketsAccess = createRegisterExtensionPlugin(({ container }) => {
    container.register(
        Authorizer.createImplementation({ implementation: WebsocketsAccess, dependencies: [] })
    );
});

const insertConnection = async (
    knex: Knex,
    connectionId: string,
    ageMs: number,
    columns: Record<string, string> = {}
) => {
    const connectedAt = new Date(Date.now() - ageMs);
    await knex("WebsocketsConnections").insert({
        connectionId,
        identityId: "someone",
        tenant: "root",
        endpoint: "https://example.execute-api.us-east-1.amazonaws.com/dev",
        connectedOn: connectedAt.toISOString(),
        ...columns
    });
};

/*
 * This setup keeps its connections in the SQL registry, as the standalone server does, but on API
 * Gateway: a connection older than 3 hours is a leftover row here, and an open tab there.
 */
describe("api-composition-aws-pg — websocket connections", () => {
    let pglite: Awaited<ReturnType<typeof startPglite>>;
    let knex: Knex;

    beforeAll(async () => {
        pglite = await startPglite();
        await pglite.runSchemaSetupEvent();
        knex = pglite.createKnex();
    });

    afterAll(async () => {
        await knex.destroy();
        await pglite.stop();
    });

    it("leaves out connections older than 3 hours", async () => {
        await insertConnection(knex, "recent", HOUR_MS);
        await insertConnection(knex, "leftover", 4 * HOUR_MS);
        const handler = createAwsPgApiHandler({
            extensions: () => [...postgresModules, grantWebsocketsAccess],
            knex
        });

        const result = await handler({
            httpMethod: "POST",
            path: "/graphql",
            headers: { "content-type": "application/json", "x-tenant": "root" },
            requestContext: { requestId: "websocket-connections" },
            body: JSON.stringify({ query: LIST_CONNECTIONS }),
            isBase64Encoded: false
        });

        const body = JSON.parse(String(result.body));
        expect(body.data.websockets.listConnections).toEqual({
            data: [{ connectionId: "recent" }],
            error: null
        });
    });

    it("lose the names an older version stored when the schema is set up", async () => {
        const table = "WebsocketsConnections";
        await knex(table).delete();
        await knex.schema.alterTable(table, builder => {
            builder.text("identityDisplayName").notNullable();
            builder.text("identityType").notNullable();
        });
        const ofOlderVersion = { identityDisplayName: "Someone", identityType: "admin" };
        await insertConnection(knex, "before", HOUR_MS, ofOlderVersion);

        // The PGlite server takes one connection at a time, and the setup opens its own.
        await knex.destroy();
        await pglite.runSchemaSetupEvent();
        knex = pglite.createKnex();

        const columns = ["identityId", "identityDisplayName", "identityType"];
        const rows = await knex(table).select(columns);
        expect(rows).toEqual([
            { identityId: "someone", identityDisplayName: null, identityType: null }
        ]);
        await insertConnection(knex, "after", HOUR_MS);
        // The older version, until the new one has replaced it everywhere.
        await insertConnection(knex, "after-by-older-version", HOUR_MS, ofOlderVersion);
        const connectionIds = await knex(table).pluck("connectionId");
        expect(connectionIds).toHaveLength(3);
    });
});
