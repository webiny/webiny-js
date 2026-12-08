import { ListLanguagesUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ListLanguagesRepository } from "./abstractions.js";
import { LanguageDto } from "./abstractions.js";

class ListLanguagesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: ListLanguagesRepository.Interface) {}

    async execute(): Promise<LanguageDto[]> {
        return await this.repository.execute();
    }
}

export const ListLanguagesUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListLanguagesUseCaseImpl,
    dependencies: [ListLanguagesRepository]
});
