import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    ResetUserMfaGateway,
    ResetUserMfaUseCase as UseCaseAbstraction
} from "./abstractions/index.js";

class ResetUserMfaUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: ResetUserMfaGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(params));
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const ResetUserMfaUseCase = UseCaseAbstraction.createImplementation({
    implementation: ResetUserMfaUseCaseImpl,
    dependencies: [ResetUserMfaGateway]
});
