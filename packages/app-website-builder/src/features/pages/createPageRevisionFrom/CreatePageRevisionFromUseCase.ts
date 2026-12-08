import { CreatePageRevisionFromUseCase as UseCaseAbstraction } from "./abstractions.js";
import { CreatePageRevisionFromRepository } from "./abstractions.js";
import { Page } from "~/domain/Page/Page.js";

class CreatePageRevisionFromUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: CreatePageRevisionFromRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(Page.create({ id: params.id }));
    }
}

export const CreatePageRevisionFromUseCase = UseCaseAbstraction.createImplementation({
    implementation: CreatePageRevisionFromUseCaseImpl,
    dependencies: [CreatePageRevisionFromRepository]
});
