import type { Result } from "@webiny/feature/api";
import type { WbNavigationPagesError } from "~/api/domain/errors.js";
import { ListPublishedPagesRepository } from "./abstractions/index.js";
import { ListPublishedPagesUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import type { ListPublishedPagesInput } from "./abstractions/index.js";
import type { ListPublishedPagesOutput } from "./abstractions/index.js";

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
