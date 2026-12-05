import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ExperimentsGateway } from "../abstractions.js";
import type { CreateVariantInput } from "../types.js";
import { CreateVariantUseCase as UseCaseAbstraction } from "./abstractions.js";

/*
 * No repository: nothing in the admin caches experiments, so the use case returns the gateway's error as
 * the failed `Result` itself.
 */
class CreateVariantUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ExperimentsGateway.Interface) {}

    async execute(input: CreateVariantInput): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.createVariant(input));
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const CreateVariantUseCase = UseCaseAbstraction.createImplementation({
    implementation: CreateVariantUseCaseImpl,
    dependencies: [ExperimentsGateway]
});
