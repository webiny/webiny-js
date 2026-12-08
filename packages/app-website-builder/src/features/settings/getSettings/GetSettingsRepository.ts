import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { GetSettingsRepository as RepositoryAbstraction } from "./abstractions/index.js";
import { GetSettingsGateway } from "./abstractions/index.js";
import type { IWebsiteBuilderSettings } from "~/features/settings/IWebsiteBuilderSettings.js";
import { settingsCache } from "~/shared/settingsCache.js";

const SETTINGS_KEY = "WebsiteBuilder/Settings";

class GetSettingsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private gateway: GetSettingsGateway.Interface) {}

    async execute(): RepositoryAbstraction.Return {
        if (settingsCache.has(SETTINGS_KEY)) {
            return Result.ok(settingsCache.get(SETTINGS_KEY) as IWebsiteBuilderSettings);
        }

        let settings: IWebsiteBuilderSettings | undefined;
        try {
            settings = await this.gateway.execute();
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        // Settings that were never saved are not an error: the editor uses the default domain.
        const resolved = settings ?? { previewDomain: "http://localhost:3000" };

        settingsCache.set(SETTINGS_KEY, resolved);

        return Result.ok(resolved);
    }
}

export const GetSettingsRepository = RepositoryAbstraction.createImplementation({
    implementation: GetSettingsRepositoryImpl,
    dependencies: [GetSettingsGateway]
});
