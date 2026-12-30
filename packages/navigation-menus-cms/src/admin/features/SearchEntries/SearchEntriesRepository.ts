import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { CmsEntryOption } from "~/admin/domain/CmsEntryOption.js";
import { SearchEntriesGateway } from "./abstractions/index.js";
import { SearchEntriesRepository as RepositoryAbstraction } from "./abstractions/index.js";

class SearchEntriesRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: SearchEntriesGateway.Interface) {}

    async execute(modelId: string, query: string): RepositoryAbstraction.Return {
        let options: CmsEntryOption[];
        try {
            options = await this.gateway.execute(modelId, query);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
        return Result.ok(options);
    }
}

export const SearchEntriesRepository = RepositoryAbstraction.createImplementation({
    implementation: SearchEntriesRepositoryImpl,
    dependencies: [SearchEntriesGateway]
});
