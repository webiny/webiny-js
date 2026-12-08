import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { UpdateSettingsRepository as RepositoryAbstraction } from "./abstractions.js";
import { UpdateSettingsGateway } from "./abstractions.js";
import { SettingsCache } from "../shared/abstractions.js";
import type { IAiPowerUpsSettings } from "../shared/abstractions.js";

class UpdateSettingsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(
        private cache: SettingsCache.Interface,
        private gateway: UpdateSettingsGateway.Interface
    ) {}

    async execute(data: IAiPowerUpsSettings): RepositoryAbstraction.Return {
        let settings: IAiPowerUpsSettings;
        try {
            settings = await this.gateway.execute(data);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        this.cache.set(settings);
        return Result.ok(settings);
    }
}

export const UpdateSettingsRepository = RepositoryAbstraction.createImplementation({
    implementation: UpdateSettingsRepositoryImpl,
    dependencies: [SettingsCache, UpdateSettingsGateway]
});
