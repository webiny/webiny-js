import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ExperimentsGateway } from "../abstractions.js";
import type { UpdateVariantInput } from "../types.js";
import { UpdateVariantUseCase as UseCaseAbstraction } from "./abstractions.js";

/*
 * No repository: nothing in the admin caches experiments, so the use case returns the gateway's error as
 * the failed `Result` itself.
 */
class UpdateVariantUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ExperimentsGateway.Interface) {}

    async execute(id: string, input: UpdateVariantInput): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.updateVariant(id, input));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const UpdateVariantUseCase = UseCaseAbstraction.createImplementation({
    implementation: UpdateVariantUseCaseImpl,
    dependencies: [ExperimentsGateway]
});
