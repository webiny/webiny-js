import { WorkflowConfigRepository } from "~/admin/config/repository/abstractions.js";
import { ListNotificationTransportsUseCase as UseCaseAbstraction } from "./abstractions.js";

class ListNotificationTransportsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: WorkflowConfigRepository.Interface) {}

    public execute(): UseCaseAbstraction.Return {
        return this.repository.listNotificationTransports();
    }
}

export const ListNotificationTransportsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListNotificationTransportsUseCaseImpl,
    dependencies: [WorkflowConfigRepository]
});
