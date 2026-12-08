import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { CreateUserGateway } from "./abstractions/index.js";
import { CreateUserUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class CreateUserUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: CreateUserGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(params));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const CreateUserUseCase = UseCaseAbstraction.createImplementation({
    implementation: CreateUserUseCaseImpl,
    dependencies: [CreateUserGateway]
});
