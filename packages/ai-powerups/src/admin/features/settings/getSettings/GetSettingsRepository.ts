import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { GetSettingsRepository as RepositoryAbstraction } from "./abstractions.js";
import { GetSettingsGateway } from "./abstractions.js";
import { SettingsCache } from "../shared/abstractions.js";

class GetSettingsRepositoryImpl implements RepositoryAbstraction.Interface {
    private pending: RepositoryAbstraction.Return | null = null;

    constructor(
        private cache: SettingsCache.Interface,
        private gateway: GetSettingsGateway.Interface
    ) {}

    async execute(): RepositoryAbstraction.Return {
        const cached = this.cache.get();
        if (cached) {
            return Result.ok(cached);
        }

        if (this.pending) {
            return this.pending;
        }

        this.pending = this.load().finally(() => {
            this.pending = null;
        });

        return this.pending;
    }

    private async load(): RepositoryAbstraction.Return {
        try {
            const data = await this.gateway.execute();
            this.cache.set(data);
            return Result.ok(data);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const GetSettingsRepository = RepositoryAbstraction.createImplementation({
    implementation: GetSettingsRepositoryImpl,
    dependencies: [SettingsCache, GetSettingsGateway]
});
