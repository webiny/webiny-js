import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { LinkUserGateway, LinkUserUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class LinkUserUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: LinkUserGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(params));
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const LinkUserUseCase = UseCaseAbstraction.createImplementation({
    implementation: LinkUserUseCaseImpl,
    dependencies: [LinkUserGateway]
});
