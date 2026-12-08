import { UpdatePageRevisionDescriptionRepository } from "./abstractions.js";
import { UpdatePageRevisionDescriptionUseCase as UseCaseAbstraction } from "./abstractions.js";

class UpdatePageRevisionDescriptionUseCaseImpl implements UseCaseAbstraction.Interface {
    public constructor(
        private readonly repository: UpdatePageRevisionDescriptionRepository.Interface
    ) {}

    public async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(params.id, params.revisionDescription);
    }
}

export const UpdatePageRevisionDescriptionUseCase = UseCaseAbstraction.createImplementation({
    implementation: UpdatePageRevisionDescriptionUseCaseImpl,
    dependencies: [UpdatePageRevisionDescriptionRepository]
});
