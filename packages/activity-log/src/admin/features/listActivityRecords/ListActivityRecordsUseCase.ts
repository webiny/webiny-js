import { ListActivityRecordsRepository } from "./abstractions.js";
import { ListActivityRecordsUseCase as UseCaseAbstraction } from "./abstractions.js";

class ListActivityRecordsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: ListActivityRecordsRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(params);
    }
}

export const ListActivityRecordsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListActivityRecordsUseCaseImpl,
    dependencies: [ListActivityRecordsRepository]
});
