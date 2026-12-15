import { Result } from "@webiny/feature/api";
import { WbNavigationPagesValidationError } from "~/api/domain/errors.js";
import { OptionalText } from "~/api/domain/OptionalText.js";
import { GetNavigationPagesByEntryIdsRepository } from "./abstractions/index.js";
import { GetNavigationPagesByEntryIdsUseCase as UseCaseAbstraction } from "./abstractions/index.js";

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
        const language = OptionalText.from(input.language);

        return this.repository.execute({
            entryIds,
            language: language.value
        });
    }
}

export const GetNavigationPagesByEntryIdsUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetNavigationPagesByEntryIdsUseCaseImpl,
    dependencies: [GetNavigationPagesByEntryIdsRepository]
});
