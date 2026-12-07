import {
    CheckMenuSlugRepository,
    CheckMenuSlugUseCase as UseCaseAbstraction
} from "./abstractions.js";

class CheckMenuSlugUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: CheckMenuSlugRepository.Interface) {}

    async execute(slug: string): UseCaseAbstraction.Return {
        return this.repository.execute(slug);
    }
}

export const CheckMenuSlugUseCase = UseCaseAbstraction.createImplementation({
    implementation: CheckMenuSlugUseCaseImpl,
    dependencies: [CheckMenuSlugRepository]
});
