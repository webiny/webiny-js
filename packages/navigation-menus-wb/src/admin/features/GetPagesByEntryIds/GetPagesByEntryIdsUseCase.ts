import {
    GetPagesByEntryIdsRepository,
    GetPagesByEntryIdsUseCase as UseCaseAbstraction
} from "./abstractions.js";

class GetPagesByEntryIdsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: GetPagesByEntryIdsRepository.Interface) {}

    async execute(entryIds: string[]): UseCaseAbstraction.Return {
        return this.repository.execute(entryIds);
    }
}

export const GetPagesByEntryIdsUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetPagesByEntryIdsUseCaseImpl,
    dependencies: [GetPagesByEntryIdsRepository]
});
