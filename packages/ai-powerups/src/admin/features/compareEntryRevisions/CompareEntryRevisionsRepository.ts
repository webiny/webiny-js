import { Result } from "@webiny/feature/admin";
import { GatewayError } from "@webiny/app/errors/index.js";
import { CompareRevisionsError } from "~/admin/domain/errors.js";
import {
    CompareEntryRevisionsRepository as RepositoryAbstraction,
    CompareEntryRevisionsGateway
} from "./abstractions.js";
import type { ICompareEntryRevisionsParams, ICompareEntryRevisionsResult } from "./abstractions.js";

class CompareEntryRevisionsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private gateway: CompareEntryRevisionsGateway.Interface) {}

    async execute(params: ICompareEntryRevisionsParams): RepositoryAbstraction.Return {
        let comparison: ICompareEntryRevisionsResult | null;
        try {
            comparison = await this.gateway.execute(params);
        } catch (error) {
            return Result.fail(GatewayError.from(error));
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
