import { ListActivityRecordsRepository } from "./abstractions.js";
import { ListActivityRecordsUseCase as UseCaseAbstraction } from "./abstractions.js";

class ListActivityRecordsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: ListActivityRecordsRepository.Interface) {}

    execute(params: UseCaseAbstraction.Params) {
        return this.repository.execute(params);
    }
}

export const ListActivityRecordsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListActivityRecordsUseCaseImpl,
    dependencies: [ListActivityRecordsRepository]
});
