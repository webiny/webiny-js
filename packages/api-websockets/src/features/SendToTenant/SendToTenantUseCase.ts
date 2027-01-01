import { Result } from "@webiny/feature/api";
import type { GenericRecord } from "@webiny/api/types.js";
import { WebsocketServiceError } from "@webiny/api-core/features/websockets/index.js";
import { WebsocketsSendToTenantUseCase } from "@webiny/api-core/features/websockets/index.js";
import { WebsocketsListConnectionsUseCase } from "~/features/ListConnections/abstractions.js";
import { WebsocketsTransport } from "~/transport/index.js";

class SendToTenantUseCaseImpl implements WebsocketsSendToTenantUseCase.Interface {
    public constructor(
        private readonly listConnections: WebsocketsListConnectionsUseCase.Interface,
        private readonly transport: WebsocketsTransport.Interface
    ) {}

    public async execute<T extends GenericRecord = GenericRecord>(
        data: WebsocketsSendToTenantUseCase.Data<T>
    ): WebsocketsSendToTenantUseCase.Return {
        // Without a filter: all connections of the current tenant.
        const connections = await this.listConnections.execute();
        if (connections.isFail()) {
            // The send declares one error, so a listing failure is carried inside it.
            return Result.fail(new WebsocketServiceError(connections.error));
        }
        try {
            await this.transport.send<T>(connections.value, data);
        } catch (error) {
            return Result.fail(new WebsocketServiceError(error as Error));
        }
        return Result.ok();
    }
}

export const SendToTenantUseCase = WebsocketsSendToTenantUseCase.createImplementation({
    implementation: SendToTenantUseCaseImpl,
    dependencies: [WebsocketsListConnectionsUseCase, WebsocketsTransport]
});
