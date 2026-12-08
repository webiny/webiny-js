import { CreatePageUseCase as UseCaseAbstraction } from "./abstractions.js";
import { CreatePageRepository } from "./abstractions.js";
import { Page } from "~/domain/Page/Page.js";

class CreatePageUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: CreatePageRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(
            Page.create({
                location: params.location,
                properties: params.properties,
                metadata: params.metadata,
                elements: params.elements,
                bindings: params.bindings,
                extensions: params.extensions,
                live: null,
                system: null,
                revisionDescription: undefined
            })
        );
    }
}

export const CreatePageUseCase = UseCaseAbstraction.createImplementation({
    implementation: CreatePageUseCaseImpl,
    dependencies: [CreatePageRepository]
});
