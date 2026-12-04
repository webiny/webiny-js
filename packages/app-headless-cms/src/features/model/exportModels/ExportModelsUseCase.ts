import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { ModelExportInvalidError } from "~/domain/contentModel/errors.js";
import { ExportModelsUseCase as UseCaseAbstraction, ExportModelsGateway } from "./abstractions.js";

/*
 * A pass-through use case: there is no repository, so it turns the gateway's error into a failed
 * `Result` itself.
 */
class ExportModelsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ExportModelsGateway.Interface) {}

    async execute(models?: string[]): UseCaseAbstraction.Return {
        let json: string;
        try {
            json = await this.gateway.execute(models);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }

        try {
            return Result.ok(JSON.parse(json));
        } catch (ex) {
            console.error(ex);
            return Result.fail(new ModelExportInvalidError());
        }
    }
}

export const ExportModelsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ExportModelsUseCaseImpl,
    dependencies: [ExportModelsGateway]
});
