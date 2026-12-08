import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { CompareRevisionsError } from "~/admin/domain/errors.js";
import { CompareEntryRevisionsRepository as RepositoryAbstraction } from "./abstractions.js";
import { CompareEntryRevisionsGateway } from "./abstractions.js";
import type { ICompareEntryRevisionsParams } from "./abstractions.js";
import type { ICompareEntryRevisionsResult } from "./abstractions.js";

class CompareEntryRevisionsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private gateway: CompareEntryRevisionsGateway.Interface) {}

    async execute(params: ICompareEntryRevisionsParams): RepositoryAbstraction.Return {
        let comparison: ICompareEntryRevisionsResult | null;
        try {
            comparison = await this.gateway.execute(params);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        if (!comparison) {
            return Result.fail(new CompareRevisionsError());
        }

        return Result.ok(comparison);
    }
}

export const CompareEntryRevisionsRepository = RepositoryAbstraction.createImplementation({
    implementation: CompareEntryRevisionsRepositoryImpl,
    dependencies: [CompareEntryRevisionsGateway]
});
