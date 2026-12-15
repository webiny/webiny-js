import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { UpdateNavigationSettingsGateway } from "./abstractions/index.js";
import { UpdateNavigationSettingsRepository as RepositoryAbstraction } from "./abstractions/index.js";
import type { UpdateNavigationSettingsInput } from "./abstractions/index.js";

class UpdateNavigationSettingsRepositoryImpl implements RepositoryAbstraction.Interface {
    constructor(private readonly gateway: UpdateNavigationSettingsGateway.Interface) {}

    async execute(input: UpdateNavigationSettingsInput): RepositoryAbstraction.Return {
        try {
            const dto = await this.gateway.execute(input);
            return Result.ok(dto);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const UpdateNavigationSettingsRepository = RepositoryAbstraction.createImplementation({
    implementation: UpdateNavigationSettingsRepositoryImpl,
    dependencies: [UpdateNavigationSettingsGateway]
});
