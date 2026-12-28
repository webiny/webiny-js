import { ChangeTenantStorageRepository } from "./abstractions.js";
import { ChangeTenantStorageUseCase as Abstraction } from "./abstractions.js";

class ChangeTenantStorageUseCaseImpl implements Abstraction.Interface {
    public constructor(private readonly repository: ChangeTenantStorageRepository.Interface) {}

    public execute(input: Abstraction.Input): Abstraction.Return {
        return this.repository.change(input);
    }
}

export const ChangeTenantStorageUseCase = Abstraction.createImplementation({
    implementation: ChangeTenantStorageUseCaseImpl,
    dependencies: [ChangeTenantStorageRepository]
});
