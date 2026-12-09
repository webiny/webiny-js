import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import {
    UpdateNavigationSettingsGateway,
    UpdateNavigationSettingsRepository as RepositoryAbstraction,
    type UpdateNavigationSettingsInput
} from "./abstractions.js";

class UpdateNavigationSettingsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: UpdateNavigationSettingsGateway.Interface) {}

    async execute(input: UpdateNavigationSettingsInput): RepositoryAbstraction.Return {
        try {
            return Result.ok(await this.gateway.execute(input));
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const UpdateNavigationSettingsRepository = RepositoryAbstraction.createImplementation({
    implementation: UpdateNavigationSettingsRepositoryImpl,
    dependencies: [UpdateNavigationSettingsGateway]
});
