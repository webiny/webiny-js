import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { SaveSettingsUseCase as UseCaseAbstraction, SaveSettingsGateway } from "./abstractions.js";
import { GetSettingsRepository } from "~/admin/features/getSettings/abstractions.js";

/*
 * Calls the gateway directly and turns what it throws into a failed `Result`. The stored settings
 * are updated only when the save succeeds.
 */
class SaveSettingsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private gateway: SaveSettingsGateway.Interface,
        private settingsRepository: GetSettingsRepository.Interface
    ) {}

    async execute(data: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            const saved = await this.gateway.execute(data);
            this.settingsRepository.updateSettings(saved);
            return Result.ok(saved);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }
    }
}

export const SaveSettingsUseCase = UseCaseAbstraction.createImplementation({
    implementation: SaveSettingsUseCaseImpl,
    dependencies: [SaveSettingsGateway, GetSettingsRepository]
});
