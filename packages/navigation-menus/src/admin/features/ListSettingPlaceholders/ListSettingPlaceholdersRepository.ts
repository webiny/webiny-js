import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { ListSettingPlaceholdersGateway } from "./abstractions/index.js";
import { ListSettingPlaceholdersRepository as RepositoryAbstraction } from "./abstractions/index.js";
import { SharedReads } from "~/shared/SharedReads.js";

class ListSettingPlaceholdersRepositoryImpl implements RepositoryAbstraction.Interface {
    private readonly reads = new SharedReads();

    constructor(private readonly gateway: ListSettingPlaceholdersGateway.Interface) {}

    async execute(
        key: string,
        context: Record<string, unknown> | null
    ): RepositoryAbstraction.Return {
        const cacheKey = `${key}\u0000${JSON.stringify(context)}`;
        try {
            const value = await this.reads.once(cacheKey, () => this.gateway.execute(key, context));
            return Result.ok(value);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const ListSettingPlaceholdersRepository = RepositoryAbstraction.createImplementation({
    implementation: ListSettingPlaceholdersRepositoryImpl,
    dependencies: [ListSettingPlaceholdersGateway]
});
