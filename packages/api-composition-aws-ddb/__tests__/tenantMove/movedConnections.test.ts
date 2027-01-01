import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { getDocumentClient } from "@webiny/db-dynamodb/testing/getDocumentClient.js";
import { createExternalToken } from "../tenantStorages/externalIdentityProvider.js";
import { externalIdentityProvider } from "../tenantStorages/externalIdentityProvider.js";
import { createGraphql } from "../tenantStorages/pgTenantStorage.js";
import { ApiGatewaySockets } from "./contract/ApiGatewaySockets.js";
import type { MoveBackend } from "./contract/MoveBackend.js";
import { MoveDriver } from "./contract/MoveDriver.js";
import { startMoveBackend } from "./startMoveBackend.js";

const TOKEN = createExternalToken("ann");

/* Tells the open pages of the person who creates it. */
const CREATE_ROLE = /* GraphQL */ `
    mutation CreateRole($data: SecurityRoleCreateInput!) {
        security {
            createRole(data: $data) {
                error {
                    code
                }
            }
        }
    }
`;

/* Root on DynamoDB and a Postgres tenant storage, on Lambda behind API Gateway. */
describe("the websocket connections of tenants on any storage, on AWS", () => {
    let backend: MoveBackend;
    let driver: MoveDriver;
    let sockets: ApiGatewaySockets;
    let graphql: ReturnType<typeof createGraphql>;

    beforeEach(async () => {
        backend = await startMoveBackend([externalIdentityProvider]);
        graphql = createGraphql(backend.handler, TOKEN);
        driver = new MoveDriver((query, variables) => graphql("root", query, variables));
        sockets = new ApiGatewaySockets(backend.handler, TOKEN);
    });

    afterEach(async () => {
        vi.restoreAllMocks();
        await backend.close();
    });

    const createRole = async (tenant: string, slug: string): Promise<void> => {
        const data = { name: slug, slug, description: "", permissions: [] };
        const { security } = await graphql(tenant, CREATE_ROLE, { data });
        expect(security.createRole.error).toBeNull();
    };

    /* The connections in root's storage. */
    const storedConnections = async (): Promise<string[]> => {
        const { Items = [] } = await getDocumentClient().query({
            TableName: String(process.env.DB_TABLE),
            KeyConditionExpression: "PK = :pk",
            ExpressionAttributeValues: { ":pk": "WS#CONNECTIONS" }
        });
        return Items.map(item => item.SK);
    };

    it("get the messages of their own tenant, and are in root's storage until they close", async () => {
        await driver.createTenant("live", backend.target);
        await driver.createTenant("neighbour", backend.target);
        await sockets.open("live-page", "live");
        await sockets.open("neighbour-page", "neighbour");
        expect(await storedConnections()).toEqual(["live-page", "neighbour-page"]);

        await createRole("live", "editor");

        expect(sockets.takeMessages("live-page")).toEqual(["record.changed"]);
        expect(sockets.takeMessages("neighbour-page")).toEqual([]);

        await sockets.close("live-page");
        expect(await storedConnections()).toEqual(["neighbour-page"]);
        await createRole("live", "author");
        expect(sockets.takeMessages("live-page")).toEqual([]);
        expect(await backend.knex.schema.hasTable("WebsocketsConnections")).toBe(false);
    });

    it("still get them when the tenant moves while they're open", async () => {
        const { handler, tasks, source, target } = backend;
        await driver.createTenant("moving", source);
        await sockets.open("open-page", "moving");

        expect((await driver.move("moving", target)).error).toBeNull();
        const until = async () => (await driver.getStep("moving")) === "catchUp";
        await tasks.run(handler, tasks.takeLast(), { until });
        expect(await driver.run("where", { tenant: "moving" })).toBe(target);
        sockets.takeMessages("open-page");
        await createRole("moving", "after-the-switch");

        expect(sockets.takeMessages("open-page")).toEqual(["record.changed"]);
        // A page that closes after the switch is forgotten too.
        await sockets.close("open-page");
        expect(await storedConnections()).toEqual([]);
    });
});
