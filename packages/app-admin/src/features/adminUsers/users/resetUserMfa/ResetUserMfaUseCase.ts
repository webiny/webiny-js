import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ResetUserMfaGateway } from "./abstractions/index.js";
import { ResetUserMfaUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class ResetUserMfaUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: ResetUserMfaGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(params));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ResetUserMfaUseCase = UseCaseAbstraction.createImplementation({
    implementation: ResetUserMfaUseCaseImpl,
    dependencies: [ResetUserMfaGateway]
});
