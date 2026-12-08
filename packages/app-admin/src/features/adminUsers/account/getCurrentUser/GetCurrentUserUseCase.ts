import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { GetCurrentUserUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { GetCurrentUserGateway } from "./abstractions/index.js";

class GetCurrentUserUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: GetCurrentUserGateway.Interface) {}

    async execute(): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute());
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const GetCurrentUserUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetCurrentUserUseCaseImpl,
    dependencies: [GetCurrentUserGateway]
});
