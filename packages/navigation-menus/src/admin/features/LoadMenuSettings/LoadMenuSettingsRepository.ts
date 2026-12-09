import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import {
    LoadMenuSettingsGateway,
    LoadMenuSettingsRepository as RepositoryAbstraction
} from "./abstractions.js";

class LoadMenuSettingsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: LoadMenuSettingsGateway.Interface) {}

    async execute(menuId: string): RepositoryAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(menuId));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const LoadMenuSettingsRepository = RepositoryAbstraction.createImplementation({
    implementation: LoadMenuSettingsRepositoryImpl,
    dependencies: [LoadMenuSettingsGateway]
});
