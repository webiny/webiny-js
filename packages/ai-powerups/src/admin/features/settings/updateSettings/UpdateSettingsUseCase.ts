import { UpdateSettingsUseCase as UseCaseAbstraction } from "./abstractions.js";
import { UpdateSettingsRepository } from "./abstractions.js";
import type { IAiPowerUpsSettings } from "~/admin/features/settings/shared/abstractions.js";

class UpdateSettingsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private repository: UpdateSettingsRepository.Interface) {}

    async execute(data: IAiPowerUpsSettings): Promise<IAiPowerUpsSettings> {
        return this.repository.execute(data);
    }
}

export const UpdateSettingsUseCase = UseCaseAbstraction.createImplementation({
    implementation: UpdateSettingsUseCaseImpl,
    dependencies: [UpdateSettingsRepository]
});
