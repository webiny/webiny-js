import { InstallTenantUseCase as UseCaseAbstraction } from "./abstractions.js";
import { InstallTenantRepository } from "./abstractions.js";

class InstallTenantUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: InstallTenantRepository.Interface) {}

    async execute(tenantId: string): UseCaseAbstraction.Return {
        return this.repository.execute(tenantId);
    }
}

export const InstallTenantUseCase = UseCaseAbstraction.createImplementation({
    implementation: InstallTenantUseCaseImpl,
    dependencies: [InstallTenantRepository]
});
