import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { SettingPlaceholder } from "~/admin/domain/settings/SettingPlaceholder.js";
import { ListSettingPlaceholdersGateway } from "./abstractions/index.js";
import { ListSettingPlaceholdersRepository as RepositoryAbstraction } from "./abstractions/index.js";

/**
 * Caches successful answers per key and context for the lifetime of the container the screen registers it in,
 * and shares one pending call between concurrent callers. A failure is never cached.
 * The cache stays because nothing below caches: the GraphQL client posts every request with `fetch`.
 */
class ListSettingPlaceholdersRepositoryImpl implements RepositoryAbstraction.Interface {
    private readonly cache = new Map<string, SettingPlaceholder[]>();
    private readonly pending = new Map<string, Promise<SettingPlaceholder[]>>();

    constructor(private readonly gateway: ListSettingPlaceholdersGateway.Interface) {}

    async execute(
        key: string,
        context: Record<string, unknown> | null
    ): RepositoryAbstraction.Return {
        const cacheKey = `${key}\u0000${JSON.stringify(context)}`;

        const cached = this.cache.get(cacheKey);
        if (cached) {
            return Result.ok(cached);
        }

        let call = this.pending.get(cacheKey);
        if (!call) {
            call = this.gateway.execute(key, context);
            this.pending.set(cacheKey, call);
        }

        try {
            const placeholders = await call;
            this.cache.set(cacheKey, placeholders);
            return Result.ok(placeholders);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        } finally {
            this.pending.delete(cacheKey);
        }
    }
}

export const ListSettingPlaceholdersRepository = RepositoryAbstraction.createImplementation({
    implementation: ListSettingPlaceholdersRepositoryImpl,
    dependencies: [ListSettingPlaceholdersGateway]
});
