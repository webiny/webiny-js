import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { AbortTaskGateway, AbortTaskUseCase as UseCaseAbstraction } from "./abstractions.js";

/*
 * Has no repository: it does the repository's job itself and turns what the gateway throws into a
 * failed `Result`.
 */
class AbortTaskUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: AbortTaskGateway.Interface) {}

    async execute(input: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(input));
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const AbortTaskUseCase = UseCaseAbstraction.createImplementation({
    implementation: AbortTaskUseCaseImpl,
    dependencies: [AbortTaskGateway]
});
