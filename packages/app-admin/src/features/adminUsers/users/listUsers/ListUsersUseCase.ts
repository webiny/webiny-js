import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ListUsersGateway, ListUsersUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class ListUsersUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: ListUsersGateway.Interface) {}

    async execute(): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute());
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const ListUsersUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListUsersUseCaseImpl,
    dependencies: [ListUsersGateway]
});
