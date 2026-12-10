import type { ActivityRecordInput } from "~/api/domain/types.js";
import { AppendActivityRecordRepository } from "./abstractions.js";
import { AppendActivityRecordUseCase as UseCaseAbstraction } from "./abstractions.js";

class AppendActivityRecordUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: AppendActivityRecordRepository.Interface) {}

    execute(record: ActivityRecordInput) {
        return this.repository.execute(record);
    }
}

export const AppendActivityRecordUseCase = UseCaseAbstraction.createImplementation({
    implementation: AppendActivityRecordUseCaseImpl,
    dependencies: [AppendActivityRecordRepository]
});
