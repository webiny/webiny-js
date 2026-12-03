import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ListUsersWhoCanReadEntriesUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListUsersWhoCanReadEntriesGateway } from "./abstractions.js";

/**
 * Calls the gateway directly (there is no repository), so it turns what the gateway throws into a
 * failed `Result` itself.
 */
class ListUsersWhoCanReadEntriesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ListUsersWhoCanReadEntriesGateway.Interface) {}

    async execute(modelId: string): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(modelId));
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const ListUsersWhoCanReadEntriesUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListUsersWhoCanReadEntriesUseCaseImpl,
    dependencies: [ListUsersWhoCanReadEntriesGateway]
});
