import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { GenerateEntryContentUseCase as UseCaseAbstraction } from "./abstractions.js";
import { GenerateEntryContentGateway } from "./abstractions.js";
import type { GenerateEntryContentParams } from "./abstractions.js";

/*
 * Has no repository: it does the repository's job itself and turns what the gateway throws into a
 * failed `Result`.
 */
class GenerateEntryContentUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: GenerateEntryContentGateway.Interface) {}

    async execute(params: GenerateEntryContentParams): UseCaseAbstraction.Return {
        try {
            await this.gateway.execute(params);
            return Result.ok();
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const GenerateEntryContentUseCase = UseCaseAbstraction.createImplementation({
    implementation: GenerateEntryContentUseCaseImpl,
    dependencies: [GenerateEntryContentGateway]
});
