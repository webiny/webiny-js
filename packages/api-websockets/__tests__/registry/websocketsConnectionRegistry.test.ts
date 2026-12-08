import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { useHandler } from "~tests/helpers/useHandler";
import { ConnectionRegistry } from "~/features/ConnectionRegistry/abstractions.js";

describe("websockets connection registry", () => {
    it("should register new connections", async () => {
        const { handle } = useHandler();
        const context = await handle();
        const registry = context.container.resolve(ConnectionRegistry);

        const result = await registry.register({
            connectionId: "connection-1",
            tenant: "root",
            identity: {
                id: "id-1",
                displayName: "John Doe",
                type: "admin"
            },
            endpoint: "https://webiny.com/dev",
            connectedOn: new Date().toISOString()
        });

        expect(result).toEqual({
            connectionId: "connection-1",
            tenant: "root",
            identity: {
                id: "id-1",
                displayName: "John Doe",
                type: "admin"
            },
            endpoint: "https://webiny.com/dev",
            connectedOn: expect.any(String)
        });

        for (let i = 2; i <= 10; i++) {
            await registry.register({
                connectionId: `connection-${i}`,
                tenant: i % 2 ? "root" : "anotherTenant",
                identity: {
                    id: `id-${i}`,
                    displayName: "John Doe",
                    type: "admin"
                },
                endpoint: "https://webiny.com/dev",
                connectedOn: new Date().toISOString()
            });
        }

        const connectionsViaIdentity1 = await registry.listViaIdentity("id-1");
        expect(connectionsViaIdentity1).toHaveLength(1);

        const connectionsViaIdentity2 = await registry.listViaIdentity("id-2");
        expect(connectionsViaIdentity2).toHaveLength(1);

        const connectionsViaIdentity3 = await registry.listViaIdentity("id-3");
        expect(connectionsViaIdentity3).toHaveLength(1);

        const connectionsViaIdentity4 = await registry.listViaIdentity("id-4");
        expect(connectionsViaIdentity4).toHaveLength(1);

        const connectionsViaIdentity5 = await registry.listViaIdentity("id-5");
        expect(connectionsViaIdentity5).toHaveLength(1);

        const connectionsViaIdentity6 = await registry.listViaIdentity("id-6");
        expect(connectionsViaIdentity6).toHaveLength(1);

        const connectionsViaIdentity7 = await registry.listViaIdentity("id-7");
        expect(connectionsViaIdentity7).toHaveLength(1);

        const connectionsViaIdentity8 = await registry.listViaIdentity("id-8");
        expect(connectionsViaIdentity8).toHaveLength(1);

        const connectionsViaIdentity9 = await registry.listViaIdentity("id-9");
        expect(connectionsViaIdentity9).toHaveLength(1);

        const connectionsViaIdentity10 = await registry.listViaIdentity("id-10");
        expect(connectionsViaIdentity10).toHaveLength(1);

        const connectionsViaRootTenant = await registry.listViaTenant("root");
        expect(connectionsViaRootTenant).toHaveLength(5);

        const connectionsViaAnotherTenant = await registry.listViaTenant("anotherTenant");
        expect(connectionsViaAnotherTenant).toHaveLength(5);
    });

    it("should unregister connections", async () => {
        const { handle } = useHandler();
        const context = await handle();
        const registry = context.container.resolve(ConnectionRegistry);

        const result = await registry.register({
            connectionId: "connection-1",
            tenant: "root",
            identity: {
                id: "id-1",
                displayName: "John Doe",
                type: "admin"
            },
            endpoint: "https://webiny.com/dev",
            connectedOn: new Date().toISOString()
        });

        expect(result).toEqual({
            connectionId: "connection-1",
            tenant: "root",
            identity: {
                id: "id-1",
                displayName: "John Doe",
                type: "admin"
            },
            endpoint: "https://webiny.com/dev",
            connectedOn: expect.any(String)
        });

        const connectionsViaIdentity = await registry.listViaIdentity("id-1");
        expect(connectionsViaIdentity).toHaveLength(1);

        const connectionsViaRootTenant = await registry.listViaTenant("root");
        expect(connectionsViaRootTenant).toHaveLength(1);

        await registry.unregister({
            connectionId: "connection-1"
        });

        const connectionsViaIdentityAfterUnregister = await registry.listViaIdentity("id-1");
        expect(connectionsViaIdentityAfterUnregister).toHaveLength(0);

        const connectionsViaRootTenantAfterUnregister = await registry.listViaTenant("root");
        expect(connectionsViaRootTenantAfterUnregister).toHaveLength(0);
    });

    it("should list only the exact tenant, not tenants that share its prefix", async () => {
        const { handle } = useHandler();
        const context = await handle();
        const registry = context.container.resolve(ConnectionRegistry);

        for (const tenant of ["acme", "acme2", "acme-eu"]) {
            await registry.register({
                connectionId: `connection-${tenant}`,
                tenant,
                identity: {
                    id: `id-${tenant}`,
                    displayName: "John Doe",
                    type: "admin"
                },
                endpoint: "https://webiny.com/dev",
                connectedOn: new Date().toISOString()
            });
        }

        const connections = await registry.listViaTenant("acme");
        const connectionIds = connections.map(connection => connection.connectionId);
        expect(connectionIds).toEqual(["connection-acme"]);
    });
});
