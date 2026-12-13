import { Result } from "@webiny/feature/api";
import {
    GetNavigationPagesByEntryIdsRepository,
    GetNavigationPagesByEntryIdsUseCase as UseCaseAbstraction
} from "./abstractions.js";

class GetNavigationPagesByEntryIdsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: GetNavigationPagesByEntryIdsRepository.Interface) {}

    async execute(input: UseCaseAbstraction.Input): UseCaseAbstraction.Return {
        const entryIds = [...new Set(input.entryIds)];
        if (entryIds.length === 0) {
            return Result.ok([]);
        }
        const language = input.language?.trim() ?? "";

        return this.repository.execute({
            entryIds,
            language: language === "" ? null : language
        });
    }
}

export const GetNavigationPagesByEntryIdsUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetNavigationPagesByEntryIdsUseCaseImpl,
    dependencies: [GetNavigationPagesByEntryIdsRepository]
});
