import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { UpdateEcommerceSettingsRepository as RepositoryAbstraction } from "./abstractions/index.js";
import { UpdateEcommerceSettingsGateway } from "./abstractions/index.js";
import { settingsCache } from "~/shared/settingsCache.js";
import { SETTINGS_KEY } from "~/features/ecommerce/settings/constants.js";

class UpdateEcommerceSettingsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private gateway: UpdateEcommerceSettingsGateway.Interface) {}

    async execute(settings: RepositoryAbstraction.Params): RepositoryAbstraction.Return {
        try {
            await this.gateway.execute(settings);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        // Cached only once the API saved them, so a failed save doesn't show unsaved settings.
        settingsCache.set(SETTINGS_KEY, settings);

        return Result.ok();
    }
}

export const UpdateEcommerceSettingsRepository = RepositoryAbstraction.createImplementation({
    implementation: UpdateEcommerceSettingsRepositoryImpl,
    dependencies: [UpdateEcommerceSettingsGateway]
});
