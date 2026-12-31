import { Result } from "@webiny/feature/api";
import { WebsocketsListConnectionsUseCase } from "@webiny/api-websockets/features/ListConnections/abstractions.js";

const MAX_CONNECTION_AGE_MS = 3 * 60 * 60 * 1000;

/*
 * API Gateway closes connections after 2 hours, so older rows are leftovers. Not in a registry: AWS
 * on Postgres shares the SQL one with the standalone server, where connections have no age limit.
 */
class ListConnectionsWithAgeLimitImpl implements WebsocketsListConnectionsUseCase.Interface {
    public constructor(private readonly decoratee: WebsocketsListConnectionsUseCase.Interface) {}

    public async execute(
        params?: WebsocketsListConnectionsUseCase.Params
    ): ReturnType<WebsocketsListConnectionsUseCase.Interface["execute"]> {
        const result = await this.decoratee.execute(params);
        if (result.isFail()) {
            return result;
        }

        const oldest = new Date(Date.now() - MAX_CONNECTION_AGE_MS).toISOString();
        const open = result.value.filter(connection => connection.connectedOn >= oldest);
        return Result.ok(open);
    }
}

export const ListConnectionsWithAgeLimit = WebsocketsListConnectionsUseCase.createDecorator({
    decorator: ListConnectionsWithAgeLimitImpl,
    dependencies: []
});
