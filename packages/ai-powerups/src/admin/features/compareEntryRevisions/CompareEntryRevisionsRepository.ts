import { CompareEntryRevisionsRepository as RepositoryAbstraction } from "./abstractions.js";
import { CompareEntryRevisionsGateway } from "./abstractions.js";
import type { ICompareEntryRevisionsParams } from "./abstractions.js";
import type { ICompareEntryRevisionsResult } from "./abstractions.js";

class CompareEntryRevisionsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private gateway: CompareEntryRevisionsGateway.Interface) {}

    async execute(params: ICompareEntryRevisionsParams): Promise<ICompareEntryRevisionsResult> {
        return this.gateway.execute(params);
    }
}

export const CompareEntryRevisionsRepository = RepositoryAbstraction.createImplementation({
    implementation: CompareEntryRevisionsRepositoryImpl,
    dependencies: [CompareEntryRevisionsGateway]
});
