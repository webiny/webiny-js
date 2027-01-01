import { vi } from "vitest";
import { ApiGatewayManagementApiClient } from "@webiny/aws-sdk/client-apigatewaymanagementapi/index.js";
import { PostToConnectionCommand } from "@webiny/aws-sdk/client-apigatewaymanagementapi/index.js";

type Handler = (event: any, context?: any) => Promise<any>;

interface Message {
    connectionId: string;
    action: string;
}

/*
 * In place of API Gateway: tells the API about sockets that open and close, and keeps what the API
 * sends to them.
 */
export class ApiGatewaySockets {
    private readonly messages: Message[] = [];
    private readonly tenants = new Map<string, string>();

    public constructor(
        private readonly handler: Handler,
        private readonly token: string
    ) {
        vi.spyOn(ApiGatewayManagementApiClient.prototype, "send").mockImplementation((async (
            command: unknown
        ) => {
            if (command instanceof PostToConnectionCommand) {
                const { ConnectionId, Data } = command.input;
                const { action } = JSON.parse(String(Data));
                this.messages.push({ connectionId: String(ConnectionId), action });
            }
            return {};
        }) as never);
    }

    public async open(connectionId: string, tenant: string): Promise<void> {
        this.tenants.set(connectionId, tenant);
        const { statusCode } = await this.send(connectionId, "connect");
        if (statusCode !== 200) {
            throw new Error(`The API refused the connection with the status ${statusCode}.`);
        }
    }

    public async close(connectionId: string): Promise<void> {
        await this.send(connectionId, "disconnect");
    }

    /* The actions of the messages sent to a socket since the last call. */
    public takeMessages(connectionId: string): string[] {
        const taken = this.messages.filter(message => message.connectionId === connectionId);
        const others = this.messages.filter(message => message.connectionId !== connectionId);
        this.messages.splice(0, this.messages.length, ...others);
        return taken.map(message => message.action);
    }

    private send(connectionId: string, event: "connect" | "disconnect") {
        return this.handler({
            requestContext: {
                routeKey: `$${event}`,
                eventType: event.toUpperCase(),
                connectionId,
                connectedAt: Date.now(),
                domainName: "sockets.example.com",
                stage: "test"
            },
            queryStringParameters: {
                token: this.token,
                tenant: this.tenants.get(connectionId)
            }
        });
    }
}
