import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { LinkUserGateway } from "./abstractions/index.js";
import { LinkUserUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class LinkUserUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: LinkUserGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(params));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const LinkUserUseCase = UseCaseAbstraction.createImplementation({
    implementation: LinkUserUseCaseImpl,
    dependencies: [LinkUserGateway]
});
