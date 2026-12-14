import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import {
    UpdateFrontendSettingsRepository as RepositoryAbstraction,
    UpdateFrontendSettingsGateway
} from "./abstractions.js";
import { CACHE_KEY, settingsCache } from "~/admin/features/settingsCache.js";

class UpdateFrontendSettingsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private gateway: UpdateFrontendSettingsGateway.Interface) {}

    async execute(data: RepositoryAbstraction.Params): RepositoryAbstraction.Return {
        try {
            const result = await this.gateway.execute(data);
            settingsCache.delete(CACHE_KEY);
            return Result.ok(result);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const UpdateFrontendSettingsRepository = RepositoryAbstraction.createImplementation({
    implementation: UpdateFrontendSettingsRepositoryImpl,
    dependencies: [UpdateFrontendSettingsGateway]
});
