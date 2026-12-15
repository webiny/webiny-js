import { Result } from "@webiny/feature/api";
import { GetNavigationSettingsBySystemUseCase as UseCaseAbstraction } from "./abstractions.js";
import { GetNavigationSettingsRepository } from "~/api/features/GetNavigationSettings/abstractions/index.js";

class GetNavigationSettingsBySystemUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly repository: GetNavigationSettingsRepository.Interface) {}

    async execute(): Promise<Result<UseCaseAbstraction.Output, UseCaseAbstraction.Error>> {
        const result = await this.repository.execute();
        if (result.isFail()) {
            return Result.fail(result.error);
        }
        return Result.ok(result.value);
    }
}

export const GetNavigationSettingsBySystemUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetNavigationSettingsBySystemUseCaseImpl,
    dependencies: [GetNavigationSettingsRepository]
});
