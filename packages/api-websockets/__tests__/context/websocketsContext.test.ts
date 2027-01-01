import { describe, it, expect, vi } from "vitest";
import { useHandler } from "~tests/helpers/useHandler";
import { ConnectionRegistry } from "~/features/ConnectionRegistry/abstractions.js";
import { WebsocketsListConnectionsUseCase } from "~/features/ListConnections/abstractions.js";
import { WebsocketsSendToIdentityUseCase } from "@webiny/api-core/features/websockets/index.js";
import { WebsocketsSendToTenantUseCase } from "@webiny/api-core/features/websockets/index.js";
import { WebsocketsTransport } from "~/transport/index.js";

describe("websockets context", () => {
    it("should properly list connections", async () => {
        const { handle } = useHandler();
        const ctx = await handle();
        const registry = ctx.container.resolve(ConnectionRegistry);
        const listConnections = ctx.container.resolve(WebsocketsListConnectionsUseCase);

        const resultNoConnections = await listConnections.execute({
            where: {
                identityId: "id-1"
            }
        });
        expect(resultNoConnections.value).toEqual([]);

        await registry.register({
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

        const resultWithConnections = await listConnections.execute({
            where: {
                identityId: "id-1"
            }
        });
        expect(resultWithConnections.value).toEqual([
            {
                connectionId: "connection-1",
                tenant: "root",
                identity: {
                    id: "id-1",
                    displayName: "John Doe",
                    type: "admin"
                },
                endpoint: "https://webiny.com/dev",
                connectedOn: expect.any(String)
            }
        ]);
    });

    it("should properly send a message via transport", async () => {
        const { handle } = useHandler();
        const ctx = await handle();
        const registry = ctx.container.resolve(ConnectionRegistry);
        const sendToIdentity = ctx.container.resolve(WebsocketsSendToIdentityUseCase);

        await registry.register({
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

        const result = await sendToIdentity.execute<{ mockData?: boolean }>(
            {
                id: "id-1"
            },
            {
                data: {
                    mockData: true
                }
            }
        );

        expect(result.isOk()).toBe(true);
    });

    it("should send a message to all open pages of the current tenant, and of no other", async () => {
        const { handle } = useHandler();
        const ctx = await handle();
        const registry = ctx.container.resolve(ConnectionRegistry);
        const sendToTenant = ctx.container.resolve(WebsocketsSendToTenantUseCase);
        const transport: WebsocketsTransport.Interface = ctx.container.resolve(WebsocketsTransport);
        const send = vi.spyOn(transport, "send");
        const connect = (connectionId: string, tenant: string, identityId: string) => {
            return registry.register({
                connectionId,
                tenant,
                identity: { id: identityId, displayName: identityId, type: "admin" },
                endpoint: "https://webiny.com/dev",
                connectedOn: new Date().toISOString()
            });
        };
        await connect("connection-1", "root", "id-1");
        await connect("connection-2", "root", "id-2");
        await connect("connection-3", "other", "id-1");

        const result = await sendToTenant.execute({ action: "something.changed" });

        expect(result.isOk()).toBe(true);
        expect(send).toHaveBeenCalledTimes(1);
        const [connections, message] = send.mock.calls[0];
        expect(connections.map(({ connectionId }) => connectionId).sort()).toEqual([
            "connection-1",
            "connection-2"
        ]);
        expect(message).toEqual({ action: "something.changed" });

        send.mockRejectedValueOnce(new Error("No connection."));
        const failed = await sendToTenant.execute({ action: "something.changed" });
        expect(failed.isFail() && failed.error.code).toBe("Websocket/Service/Error");
    });
});
