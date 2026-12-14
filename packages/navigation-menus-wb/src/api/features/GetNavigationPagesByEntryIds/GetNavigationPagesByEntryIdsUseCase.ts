import { Result } from "@webiny/feature/api";
import { WbNavigationPagesValidationError } from "~/api/domain/errors.js";
import { GetNavigationPagesByEntryIdsRepository } from "./abstractions.js";
import { GetNavigationPagesByEntryIdsUseCase as UseCaseAbstraction } from "./abstractions.js";

/** Bounds the one page list read a request makes. */
const MAX_ENTRY_IDS = 50;

class GetNavigationPagesByEntryIdsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: GetNavigationPagesByEntryIdsRepository.Interface) {}

    async execute(input: UseCaseAbstraction.Input): UseCaseAbstraction.Return {
        const entryIds = [...new Set(input.entryIds)];
        if (entryIds.length === 0) {
            return Result.ok([]);
        }
        if (entryIds.length > MAX_ENTRY_IDS) {
            return Result.fail(
                new WbNavigationPagesValidationError(
                    `At most ${MAX_ENTRY_IDS} entry ids can be read at once.`
                )
            );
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
