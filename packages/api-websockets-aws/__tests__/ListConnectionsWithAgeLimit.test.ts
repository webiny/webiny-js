import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { mockClient } from "aws-sdk-client-mock";
import { ApiGatewayManagementApiClient } from "@webiny/aws-sdk/client-apigatewaymanagementapi/index.js";
import { DeleteConnectionCommand } from "@webiny/aws-sdk/client-apigatewaymanagementapi/index.js";
import { PostToConnectionCommand } from "@webiny/aws-sdk/client-apigatewaymanagementapi/index.js";
import { WebsocketsSendToIdentityUseCase } from "@webiny/api-core/features/websockets/index.js";
import { ConnectionRegistry } from "@webiny/api-websockets/features/ConnectionRegistry/abstractions.js";
import { WebsocketsDisconnectUseCase } from "@webiny/api-websockets/features/Disconnect/abstractions.js";
import { WebsocketsListConnectionsUseCase } from "@webiny/api-websockets/features/ListConnections/abstractions.js";
import { useHandler } from "~tests/helpers/useHandler.js";

const MINUTE_MS = 60_000;
const HOUR_MS = 60 * MINUTE_MS;
const IDENTITY = { id: "id-1", displayName: "John Doe", type: "admin" };

const apiGateway = mockClient(ApiGatewayManagementApiClient);

const setup = async () => {
    const { handle } = useHandler();
    const { container } = await handle();
    const registry: ConnectionRegistry.Interface = container.resolve(ConnectionRegistry);

    const connect = async (connectionId: string, ageMs: number) => {
        const connectedAt = new Date(Date.now() - ageMs);
        await registry.register({
            connectionId,
            tenant: "root",
            identity: IDENTITY,
            endpoint: "https://webiny.com/dev",
            connectedOn: connectedAt.toISOString()
        });
    };

    await connect("recent", 3 * HOUR_MS - MINUTE_MS);
    await connect("leftover", 3 * HOUR_MS + MINUTE_MS);

    return { container, registry };
};

describe("connections on AWS", () => {
    beforeEach(() => {
        apiGateway.reset();
    });

    it.each([
        ["the tenant", undefined],
        ["an identity", { identityId: IDENTITY.id }],
        ["connection ids", { connections: ["recent", "leftover"] }]
    ])("leaves out connections older than 3 hours when listed by %s", async (_label, where) => {
        const { container } = await setup();
        const listConnections: WebsocketsListConnectionsUseCase.Interface = container.resolve(
            WebsocketsListConnectionsUseCase
        );

        const result = await listConnections.execute({ where });

        expect(result.value.map(connection => connection.connectionId)).toEqual(["recent"]);
    });

    it("sends nothing to connections older than 3 hours", async () => {
        const { container } = await setup();
        const sendToIdentity: WebsocketsSendToIdentityUseCase.Interface = container.resolve(
            WebsocketsSendToIdentityUseCase
        );

        const result = await sendToIdentity.execute(IDENTITY, { action: "test" });

        expect(result.isOk()).toBe(true);
        const sent = apiGateway.commandCalls(PostToConnectionCommand);
        expect(sent.map(call => call.args[0].input.ConnectionId)).toEqual(["recent"]);
    });

    it("disconnects only the connections it lists", async () => {
        const { container, registry } = await setup();
        const disconnect: WebsocketsDisconnectUseCase.Interface = container.resolve(
            WebsocketsDisconnectUseCase
        );

        const result = await disconnect.execute();

        expect(result.value.map(connection => connection.connectionId)).toEqual(["recent"]);
        const deleted = apiGateway.commandCalls(DeleteConnectionCommand);
        expect(deleted.map(call => call.args[0].input.ConnectionId)).toEqual(["recent"]);
        const rows = await registry.listAll();
        expect(rows.map(row => row.connectionId)).toEqual(["leftover"]);
    });
});
