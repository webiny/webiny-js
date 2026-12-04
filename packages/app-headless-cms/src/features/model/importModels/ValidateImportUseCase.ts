import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    ValidateImportUseCase as UseCaseAbstraction,
    ValidateImportGateway,
    type ImportModelsData
} from "./abstractions.js";

class ValidateImportUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ValidateImportGateway.Interface) {}

    async execute(data: ImportModelsData): UseCaseAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(data));
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const ValidateImportUseCase = UseCaseAbstraction.createImplementation({
    implementation: ValidateImportUseCaseImpl,
    dependencies: [ValidateImportGateway]
});
