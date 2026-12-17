import { FindStaleActivityRecordsRepository } from "./abstractions.js";
import { FindStaleActivityRecordsUseCase as UseCaseAbstraction } from "./abstractions.js";

class FindStaleActivityRecordsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: FindStaleActivityRecordsRepository.Interface) {}

    execute(params: UseCaseAbstraction.Params) {
        return this.repository.execute(params);
    }
}

export const FindStaleActivityRecordsUseCase = UseCaseAbstraction.createImplementation({
    implementation: FindStaleActivityRecordsUseCaseImpl,
    dependencies: [FindStaleActivityRecordsRepository]
});
