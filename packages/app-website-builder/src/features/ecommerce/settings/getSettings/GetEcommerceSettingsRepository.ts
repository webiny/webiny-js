import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import {
    GetEcommerceSettingsRepository as RepositoryAbstraction,
    GetEcommerceSettingsGateway
} from "./abstractions/index.js";
import { settingsCache } from "~/shared/settingsCache.js";
import { SETTINGS_KEY } from "~/features/ecommerce/settings/constants.js";
import type { AllEcommerceSettings } from "~/features/ecommerce/settings/types.js";

class GetEcommerceSettingsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private gateway: GetEcommerceSettingsGateway.Interface) {}

    async execute(): RepositoryAbstraction.Return {
        if (settingsCache.has(SETTINGS_KEY)) {
            return Result.ok(settingsCache.get(SETTINGS_KEY) as AllEcommerceSettings);
        }

        let settings: AllEcommerceSettings;
        try {
            settings = (await this.gateway.execute()) || {};
        } catch (error) {
            return Result.fail(GatewayError.from(error));
        }

        settingsCache.set(SETTINGS_KEY, settings);

        return Result.ok(settings);
    }
}

export const GetEcommerceSettingsRepository = RepositoryAbstraction.createImplementation({
    implementation: GetEcommerceSettingsRepositoryImpl,
    dependencies: [GetEcommerceSettingsGateway]
});
