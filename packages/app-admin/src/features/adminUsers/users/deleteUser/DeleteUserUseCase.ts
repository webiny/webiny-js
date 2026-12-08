import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { DeleteUserGateway } from "./abstractions/index.js";
import { DeleteUserUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class DeleteUserUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: DeleteUserGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(params));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const DeleteUserUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeleteUserUseCaseImpl,
    dependencies: [DeleteUserGateway]
});
