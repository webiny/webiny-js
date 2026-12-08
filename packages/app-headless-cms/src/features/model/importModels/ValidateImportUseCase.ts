import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ValidateImportUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ValidateImportGateway } from "./abstractions.js";
import { type ImportModelsData } from "./abstractions.js";

class ValidateImportUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ValidateImportGateway.Interface) {}

    async execute(data: ImportModelsData): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(data));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ValidateImportUseCase = UseCaseAbstraction.createImplementation({
    implementation: ValidateImportUseCaseImpl,
    dependencies: [ValidateImportGateway]
});
