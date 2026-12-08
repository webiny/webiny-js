import { EnableTenantUseCase as UseCaseAbstraction } from "./abstractions.js";
import { EnableTenantRepository } from "./abstractions.js";

class EnableTenantUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: EnableTenantRepository.Interface) {}

    async execute(tenantId: string): UseCaseAbstraction.Return {
        return this.repository.execute(tenantId);
    }
}

export const EnableTenantUseCase = UseCaseAbstraction.createImplementation({
    implementation: EnableTenantUseCaseImpl,
    dependencies: [EnableTenantRepository]
});
