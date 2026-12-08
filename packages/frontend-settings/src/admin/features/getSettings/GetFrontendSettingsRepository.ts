import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { GetFrontendSettingsRepository as RepositoryAbstraction } from "./abstractions.js";
import { GetFrontendSettingsGateway } from "./abstractions.js";
import type { IFrontendSettings } from "~/shared/types.js";
import { CACHE_KEY } from "~/admin/features/settingsCache.js";
import { settingsCache } from "~/admin/features/settingsCache.js";

/*
 * What the settings are before anything is saved: no settings is not a missing record, so it
 * loads as the defaults.
 */
const DEFAULT_SETTINGS: IFrontendSettings = {
    domain: "http://localhost:3000",
    starterKits: []
};

class GetFrontendSettingsRepositoryImpl implements RepositoryAbstraction.Interface {
    private pending: RepositoryAbstraction.Return | null = null;

    constructor(private gateway: GetFrontendSettingsGateway.Interface) {}

    async execute(): RepositoryAbstraction.Return {
        if (settingsCache.has(CACHE_KEY)) {
            return Result.ok(settingsCache.get(CACHE_KEY) as IFrontendSettings);
        }

        // Every preview consumer asks for the settings on mount; share one request between them.
        if (!this.pending) {
            this.pending = this.load().finally(() => {
                this.pending = null;
            });
        }

        return this.pending;
    }

    private async load(): RepositoryAbstraction.Return {
        let stored: IFrontendSettings | null;
        try {
            stored = await this.gateway.execute();
        } catch (error) {
            // A failed request is not cached, so a retry can still load the settings.
            return Result.fail(DomainError.from(error));
        }

        const settings = stored ?? { ...DEFAULT_SETTINGS };
        settingsCache.set(CACHE_KEY, settings);
        return Result.ok(settings);
    }
}

export const GetFrontendSettingsRepository = RepositoryAbstraction.createImplementation({
    implementation: GetFrontendSettingsRepositoryImpl,
    dependencies: [GetFrontendSettingsGateway]
});
