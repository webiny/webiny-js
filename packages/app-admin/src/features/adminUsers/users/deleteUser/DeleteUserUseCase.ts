import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    DeleteUserGateway,
    DeleteUserUseCase as UseCaseAbstraction
} from "./abstractions/index.js";

class DeleteUserUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: DeleteUserGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(params));
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const DeleteUserUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeleteUserUseCaseImpl,
    dependencies: [DeleteUserGateway]
});
