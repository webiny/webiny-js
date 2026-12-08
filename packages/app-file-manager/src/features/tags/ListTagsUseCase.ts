import { ListTagsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListTagsRepository } from "./abstractions.js";
import { type ListTagsUseCaseParams } from "./abstractions.js";
import { type ListTagsUseCaseResult } from "./abstractions.js";

class ListTagsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: ListTagsRepository.Interface) {}

    async execute(params: ListTagsUseCaseParams = {}): Promise<ListTagsUseCaseResult> {
        return this.repository.execute({
            where: params.where
        });
    }
}

export const ListTagsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListTagsUseCaseImpl,
    dependencies: [ListTagsRepository]
});
