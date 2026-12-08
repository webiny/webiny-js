import { ListAuditLogsRepository } from "./abstractions/index.js";
import { ListAuditLogsUseCase as UseCaseAbstraction } from "./abstractions/index.js";

class ListAuditLogsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: ListAuditLogsRepository.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        return this.repository.execute(params);
    }
}

export const ListAuditLogsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListAuditLogsUseCaseImpl,
    dependencies: [ListAuditLogsRepository]
});
