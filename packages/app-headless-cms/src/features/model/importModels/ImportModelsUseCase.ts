import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ImportModelsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ImportModelsGateway } from "./abstractions.js";
import { type ImportModelsData } from "./abstractions.js";

class ImportModelsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ImportModelsGateway.Interface) {}

    async execute(data: ImportModelsData): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(data));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ImportModelsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ImportModelsUseCaseImpl,
    dependencies: [ImportModelsGateway]
});
