import {
    ApiGatewayManagementApiClient,
    DeleteConnectionCommand,
    PostToConnectionCommand
} from "@webiny/aws-sdk/client-apigatewaymanagementapi/index.js";
import { WebsocketsTransport } from "@webiny/api-websockets/transport/index.js";
import type { GenericRecord } from "@webiny/api/types.js";

/* A message can be for every open page of a tenant. */
const SEND_AT_ONCE = 25;

class AwsWebsocketsTransportImpl implements WebsocketsTransport.Interface {
    private readonly clients = new Map<string, ApiGatewayManagementApiClient>();

    public async send<T extends GenericRecord = GenericRecord>(
        connections: WebsocketsTransport.SendConnection[],
        data: WebsocketsTransport.SendData<T>
    ): Promise<void> {
        const message = JSON.stringify(data);
        for (let start = 0; start < connections.length; start += SEND_AT_ONCE) {
            const part = connections.slice(start, start + SEND_AT_ONCE);
            await Promise.all(part.map(connection => this.sendTo(connection, message)));
        }
    }

    public async disconnect(connections: WebsocketsTransport.DisconnectConnection[]) {
        for (const connection of connections) {
            try {
                const client = this.getClient(connection.endpoint);
                const command = new DeleteConnectionCommand({
                    ConnectionId: connection.connectionId
                });
                await client.send(command);
            } catch (ex) {
                console.error(
                    `Failed to disconnect connection "${connection.connectionId}". Check logs for more information.`
                );
                console.log(ex);
            }
        }
    }

    private async sendTo(
        connection: WebsocketsTransport.SendConnection,
        message: string
    ): Promise<void> {
        try {
            const client = this.getClient(connection.endpoint);

            const command = new PostToConnectionCommand({
                ConnectionId: connection.connectionId,
                Data: message
            });
            await client.send(command);
        } catch (ex) {
            console.error(
                `Failed to send message to connection "${connection.connectionId}". Check logs for more information.`
            );
            console.log(ex);
        }
    }

    private getClient(endpoint: string): ApiGatewayManagementApiClient {
        const client = this.clients.get(endpoint);
        if (client) {
            return client;
        }
        const newClient = new ApiGatewayManagementApiClient({
            endpoint
        });
        this.clients.set(endpoint, newClient);
        return newClient;
    }
}

export const AwsWebsocketsTransport = WebsocketsTransport.createImplementation({
    implementation: AwsWebsocketsTransportImpl,
    dependencies: []
});
