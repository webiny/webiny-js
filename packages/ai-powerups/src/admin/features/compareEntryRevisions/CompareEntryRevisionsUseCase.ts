import { CompareEntryRevisionsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { CompareEntryRevisionsRepository } from "./abstractions.js";
import type { ICompareEntryRevisionsParams } from "./abstractions.js";
import type { ICompareEntryRevisionsResult } from "./abstractions.js";

class CompareEntryRevisionsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: CompareEntryRevisionsRepository.Interface) {}

    async execute(params: ICompareEntryRevisionsParams): Promise<ICompareEntryRevisionsResult> {
        return this.repository.execute(params);
    }
}

export const CompareEntryRevisionsUseCase = UseCaseAbstraction.createImplementation({
    implementation: CompareEntryRevisionsUseCaseImpl,
    dependencies: [CompareEntryRevisionsRepository]
});
