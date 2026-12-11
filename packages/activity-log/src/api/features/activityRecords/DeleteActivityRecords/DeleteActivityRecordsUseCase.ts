import { DeleteActivityRecordsRepository } from "./abstractions.js";
import { DeleteActivityRecordsUseCase as UseCaseAbstraction } from "./abstractions.js";

class DeleteActivityRecordsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: DeleteActivityRecordsRepository.Interface) {}

    execute(params: UseCaseAbstraction.Params) {
        return this.repository.execute(params);
    }
}

export const DeleteActivityRecordsUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeleteActivityRecordsUseCaseImpl,
    dependencies: [DeleteActivityRecordsRepository]
});
