import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import type { WbPageOption } from "~/admin/domain/WbPageOption.js";
import { GetPagesByEntryIdsGateway } from "./abstractions/index.js";
import { GetPagesByEntryIdsRepository as RepositoryAbstraction } from "./abstractions/index.js";

class GetPagesByEntryIdsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: GetPagesByEntryIdsGateway.Interface) {}

    async execute(entryIds: string[], language: string | null): RepositoryAbstraction.Return {
        let options: WbPageOption[];
        try {
            options = await this.gateway.execute(entryIds, language);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
        return Result.ok(options);
    }
}

export const GetPagesByEntryIdsRepository = RepositoryAbstraction.createImplementation({
    implementation: GetPagesByEntryIdsRepositoryImpl,
    dependencies: [GetPagesByEntryIdsGateway]
});
