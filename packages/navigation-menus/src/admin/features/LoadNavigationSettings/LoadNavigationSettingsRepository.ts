import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { LoadNavigationSettingsGateway } from "./abstractions.js";
import { LoadNavigationSettingsRepository as RepositoryAbstraction } from "./abstractions.js";

class LoadNavigationSettingsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: LoadNavigationSettingsGateway.Interface) {}

    async execute(): RepositoryAbstraction.Return {
        try {
            const dto = await this.gateway.execute();
            return Result.ok(dto);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const LoadNavigationSettingsRepository = RepositoryAbstraction.createImplementation({
    implementation: LoadNavigationSettingsRepositoryImpl,
    dependencies: [LoadNavigationSettingsGateway]
});
