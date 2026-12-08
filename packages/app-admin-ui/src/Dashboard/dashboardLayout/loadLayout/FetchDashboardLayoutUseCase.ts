import { DashboardLayoutRepository } from "../repository/abstractions.js";
import { FetchDashboardLayoutUseCase as UseCaseAbstraction } from "./abstractions.js";

class FetchDashboardLayoutUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: DashboardLayoutRepository.Interface) {}

    async execute(userId: string): UseCaseAbstraction.Return {
        return this.repository.fetch(userId);
    }
}

export const FetchDashboardLayoutUseCase = UseCaseAbstraction.createImplementation({
    implementation: FetchDashboardLayoutUseCaseImpl,
    dependencies: [DashboardLayoutRepository]
});
