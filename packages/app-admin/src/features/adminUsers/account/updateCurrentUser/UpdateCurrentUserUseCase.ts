import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    UpdateCurrentUserUseCase as UseCaseAbstraction,
    UpdateCurrentUserGateway
} from "./abstractions/index.js";

class UpdateCurrentUserUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: UpdateCurrentUserGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(params));
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const UpdateCurrentUserUseCase = UseCaseAbstraction.createImplementation({
    implementation: UpdateCurrentUserUseCaseImpl,
    dependencies: [UpdateCurrentUserGateway]
});
