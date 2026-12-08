import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { UpdateSettingsRepository as RepositoryAbstraction } from "./abstractions/index.js";
import { UpdateSettingsGateway } from "./abstractions/index.js";
import { settingsCache } from "~/shared/settingsCache.js";

const SETTINGS_KEY = "WebsiteBuilder/Settings";

class UpdateSettingsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private gateway: UpdateSettingsGateway.Interface) {}

    async execute(settings: RepositoryAbstraction.Params): RepositoryAbstraction.Return {
        try {
            await this.gateway.execute(settings);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        // Cached only once the API saved them, so a failed save doesn't leave unsaved settings.
        settingsCache.set(SETTINGS_KEY, settings);

        return Result.ok();
    }
}

export const UpdateSettingsRepository = RepositoryAbstraction.createImplementation({
    implementation: UpdateSettingsRepositoryImpl,
    dependencies: [UpdateSettingsGateway]
});
