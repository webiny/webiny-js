import { afterAll } from "vitest";
import { afterEach } from "vitest";
import { beforeAll } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { WebSocket } from "ws";
import { createRegisterExtensionPlugin } from "@webiny/handler";
import { Extension as TenantManagerExtension } from "@webiny/tenant-manager/api/Extension.js";
import { DATA_SYNC_CHANGED_ACTION } from "@webiny/tenant-manager/shared/liveUpdateActions.js";
import { TENANT_MOVE_CHANGED_ACTION } from "@webiny/tenant-manager/shared/liveUpdateActions.js";
import { TENANT_MOVE_STARTED_ACTION } from "@webiny/tenant-manager/shared/liveUpdateActions.js";
import { MoveDriver } from "../../../api-composition-aws-ddb/__tests__/tenantMove/contract/MoveDriver.js";
import { moveActions } from "../../../api-composition-aws-ddb/__tests__/tenantMove/contract/moveProbe.js";
import { PG_A } from "../signIn/startSignInServer.js";
import { PG_B } from "../signIn/startSignInServer.js";
import { SignInServer } from "../signIn/startSignInServer.js";

const TABLE = "WebsocketsConnections";

/* Tells the open pages of the person who creates it. */
const CREATE_ROLE = /* GraphQL */ `
    mutation CreateRole($data: SecurityRoleCreateInput!) {
        security {
            createRole(data: $data) {
                data {
                    id
                }
                error {
                    code
                }
            }
        }
    }
`;

const LIST_CONNECTIONS = /* GraphQL */ `
    query ListConnections {
        websockets {
            listConnections {
                data {
                    connectionId
                }
                error {
                    code
                }
            }
        }
    }
`;

const tenantManager = createRegisterExtensionPlugin(({ container }) => {
    TenantManagerExtension.register(container);
});

/* A page of root's admin that is open in a tenant. */
interface OpenPage {
    socket: WebSocket;
    /* The actions of the messages it got. */
    actions: string[];
}

/* Root on one Postgres, tenants on two others, and real websockets. */
describe("the websocket connections of tenants on any storage", () => {
    let app: SignInServer;
    let driver: MoveDriver;
    const pages: OpenPage[] = [];

    beforeAll(async () => {
        app = await SignInServer.start([tenantManager], moveActions);
        driver = new MoveDriver((query, variables) => {
            return app.send(query, variables, { token: app.adminToken });
        });
    });

    // The server can't close while a socket is open.
    afterEach(async () => {
        pages.splice(0).forEach(page => page.socket.terminate());
        await expect.poll(async () => (await connectedTenants()).length).toBe(0);
    });

    afterAll(async () => {
        await app.close();
    });

    const connectedTenants = (): Promise<string[]> => {
        return app.server.connections.default(TABLE).orderBy("tenant").pluck("tenant");
    };

    const openPage = async (tenant: string): Promise<OpenPage> => {
        const query = new URLSearchParams({ token: app.adminToken, tenant });
        const socket = new WebSocket(`ws://127.0.0.1:${app.server.port}/ws?${query}`);
        const page: OpenPage = { socket, actions: [] };
        pages.push(page);
        socket.on("message", raw => page.actions.push(JSON.parse(raw.toString()).action));
        await new Promise((resolve, reject) => {
            socket.once("open", resolve);
            socket.once("error", reject);
        });
        await expect.poll(connectedTenants).toContain(tenant);
        return page;
    };

    const createRole = async (tenant: string, slug: string): Promise<void> => {
        const data = { name: slug, slug, description: "", permissions: [] };
        const options = { token: app.adminToken, tenant };
        const { security } = await app.send(CREATE_ROLE, { data }, options);
        expect(security.createRole.error).toBeNull();
    };

    const countConnections = async (tenant: string): Promise<number> => {
        const { websockets } = await app.send(
            LIST_CONNECTIONS,
            {},
            { token: app.adminToken, tenant }
        );
        expect(websockets.listConnections.error).toBeNull();
        return websockets.listConnections.data.length;
    };

    it("get the messages of their own tenant, and of no other", async () => {
        await driver.createTenant("live", PG_A);
        await driver.createTenant("neighbour", PG_A);
        await driver.createTenant("distant", PG_B);
        const live = await openPage("live");
        const others = [
            await openPage("neighbour"),
            await openPage("distant"),
            await openPage("root")
        ];

        await createRole("live", "editor");

        await expect.poll(() => live.actions).toEqual(["record.changed"]);
        expect(await countConnections("live")).toBe(1);
        // One message each of their own: whatever was sent to them before has arrived by then.
        await createRole("neighbour", "editor");
        await createRole("distant", "editor");
        await createRole("root", "editor");
        for (const other of others) {
            await expect.poll(() => other.actions).toEqual(["record.changed"]);
        }
        expect(live.actions).toEqual(["record.changed"]);
    });

    it("still get them when the tenant moves while they're open", async () => {
        await driver.createTenant("moving", PG_A);
        const page = await openPage("moving");
        const rootPage = await openPage("root");

        expect((await driver.move("moving", PG_B)).error).toBeNull();
        await expect
            .poll(async () => (await driver.findMove("moving")).roundCount, { timeout: 15_000 })
            .toBe(1);
        // Each page is told about the move what concerns it, and only that.
        await expect.poll(() => new Set(page.actions)).toEqual(new Set([DATA_SYNC_CHANGED_ACTION]));
        await expect.poll(() => rootPage.actions).toContain(TENANT_MOVE_CHANGED_ACTION);
        expect(rootPage.actions[0]).toBe(TENANT_MOVE_STARTED_ACTION);
        expect(rootPage.actions).not.toContain(DATA_SYNC_CHANGED_ACTION);

        await createRole("moving", "after-the-switch");
        await expect.poll(() => page.actions).toContain("record.changed");
    });

    it("are in root's storage only, until they close", async () => {
        await driver.createTenant("closing", PG_A);
        const page = await openPage("closing");
        expect(await connectedTenants()).toEqual(["closing"]);

        page.socket.close();

        await expect.poll(connectedTenants).toEqual([]);
        for (const storage of [PG_A, PG_B]) {
            expect(await app.server.connections[storage].schema.hasTable(TABLE)).toBe(false);
        }
    });
});
