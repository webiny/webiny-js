import type { Result } from "@webiny/feature/api";
import type { WbNavigationPagesError } from "~/api/domain/errors.js";
import {
    ListPublishedPagesRepository,
    ListPublishedPagesUseCase as UseCaseAbstraction,
    type ListPublishedPagesInput,
    type ListPublishedPagesOutput
} from "./abstractions.js";

class ListPublishedPagesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: ListPublishedPagesRepository.Interface) {}

    async execute(
        input: ListPublishedPagesInput
    ): Promise<Result<ListPublishedPagesOutput, WbNavigationPagesError>> {
        return this.repository.execute(input);
    }
}

export const ListPublishedPagesUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListPublishedPagesUseCaseImpl,
    dependencies: [ListPublishedPagesRepository]
});
