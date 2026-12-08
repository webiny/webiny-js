import { CompareEntryRevisionsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { CompareEntryRevisionsRepository } from "./abstractions.js";
import type { ICompareEntryRevisionsParams } from "./abstractions.js";

class CompareEntryRevisionsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: CompareEntryRevisionsRepository.Interface) {}

    async execute(params: ICompareEntryRevisionsParams): UseCaseAbstraction.Return {
        return this.repository.execute(params);
    }
}

export const CompareEntryRevisionsUseCase = UseCaseAbstraction.createImplementation({
    implementation: CompareEntryRevisionsUseCaseImpl,
    dependencies: [CompareEntryRevisionsRepository]
});
