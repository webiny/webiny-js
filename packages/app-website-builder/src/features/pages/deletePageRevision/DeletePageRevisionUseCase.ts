import { DeletePageRevisionUseCase as UseCaseAbstraction } from "./abstractions.js";
import { DeletePageRevisionRepository } from "./abstractions.js";
import { Page } from "~/domain/Page/Page.js";

class DeletePageRevisionUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: DeletePageRevisionRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(Page.create({ id: params.id }));
    }
}

export const DeletePageRevisionUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeletePageRevisionUseCaseImpl,
    dependencies: [DeletePageRevisionRepository]
});
