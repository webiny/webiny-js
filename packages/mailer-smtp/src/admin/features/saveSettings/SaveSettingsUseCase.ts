import type { MailerSettings } from "~/admin/types.js";
import type { TransportSettings } from "~/admin/types.js";
import { SaveSettingsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { SaveSettingsGateway } from "./abstractions.js";
import { GetSettingsRepository } from "~/admin/features/getSettings/abstractions.js";

class SaveSettingsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private gateway: SaveSettingsGateway.Interface,
        private settingsRepository: GetSettingsRepository.Interface
    ) {}

    async execute(data: TransportSettings): Promise<MailerSettings> {
        const result = await this.gateway.execute(data);
        this.settingsRepository.updateSettings(result);
        return result;
    }
}

export const SaveSettingsUseCase = UseCaseAbstraction.createImplementation({
    implementation: SaveSettingsUseCaseImpl,
    dependencies: [SaveSettingsGateway, GetSettingsRepository]
});
