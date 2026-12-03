import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    CreateUserGateway,
    CreateUserUseCase as UseCaseAbstraction
} from "./abstractions/index.js";

class CreateUserUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: CreateUserGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(params));
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const CreateUserUseCase = UseCaseAbstraction.createImplementation({
    implementation: CreateUserUseCaseImpl,
    dependencies: [CreateUserGateway]
});
