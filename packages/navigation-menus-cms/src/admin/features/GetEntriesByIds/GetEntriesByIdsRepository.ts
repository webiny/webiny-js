import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { CmsEntryOption } from "~/admin/domain/CmsEntryOption.js";
import { GetEntriesByIdsGateway } from "./abstractions/index.js";
import { GetEntriesByIdsRepository as RepositoryAbstraction } from "./abstractions/index.js";

class GetEntriesByIdsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: GetEntriesByIdsGateway.Interface) {}

    async execute(modelId: string, entryIds: string[]): RepositoryAbstraction.Return {
        let options: CmsEntryOption[];
        try {
            options = await this.gateway.execute(modelId, entryIds);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
        return Result.ok(options);
    }
}

export const GetEntriesByIdsRepository = RepositoryAbstraction.createImplementation({
    implementation: GetEntriesByIdsRepositoryImpl,
    dependencies: [GetEntriesByIdsGateway]
});
