import { ListPagesUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListPagesRepository } from "./abstractions.js";
import { type IListPagesUseCaseParams } from "./abstractions.js";
import { type IListPagesUseCaseResult } from "./abstractions.js";

class ListPagesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: ListPagesRepository.Interface) {}

    async execute(params: IListPagesUseCaseParams): Promise<IListPagesUseCaseResult> {
        return this.repository.execute(params);
    }
}

export const ListPagesUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListPagesUseCaseImpl,
    dependencies: [ListPagesRepository]
});
