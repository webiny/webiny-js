import { UpdateRevisionDescriptionUseCase as UseCaseAbstraction } from "./abstractions.js";
import { UpdateRevisionDescriptionRepository } from "./abstractions.js";

class UpdateRevisionDescriptionUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: UpdateRevisionDescriptionRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(params);
    }
}

export const UpdateRevisionDescriptionUseCase = UseCaseAbstraction.createImplementation({
    implementation: UpdateRevisionDescriptionUseCaseImpl,
    dependencies: [UpdateRevisionDescriptionRepository]
});
