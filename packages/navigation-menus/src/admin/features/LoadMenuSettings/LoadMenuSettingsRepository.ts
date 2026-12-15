import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { LoadMenuSettingsGateway } from "./abstractions/index.js";
import { LoadMenuSettingsRepository as RepositoryAbstraction } from "./abstractions/index.js";

class LoadMenuSettingsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: LoadMenuSettingsGateway.Interface) {}

    async execute(menuId: string): RepositoryAbstraction.Return {
        try {
            const dto = await this.gateway.execute(menuId);
            return Result.ok(dto);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const LoadMenuSettingsRepository = RepositoryAbstraction.createImplementation({
    implementation: LoadMenuSettingsRepositoryImpl,
    dependencies: [LoadMenuSettingsGateway]
});
