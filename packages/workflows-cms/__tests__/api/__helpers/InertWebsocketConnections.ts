import { Result } from "@webiny/feature/api";
import { WebsocketsListConnectionsUseCase } from "@webiny/api-websockets/exports/api.js";
import type { WebsocketsError } from "@webiny/api-websockets/features/shared/errors.js";

export class InertWebsocketConnections implements WebsocketsListConnectionsUseCase.Interface {
    public async execute(): Promise<
        Result<WebsocketsListConnectionsUseCase.RegistryData[], WebsocketsError>
    > {
        return Result.ok([]);
    }
}
