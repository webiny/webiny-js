import { Result } from "@webiny/feature/api";
import { GetMenuSettingsRecordBySystemUseCase as UseCaseAbstraction } from "./abstractions.js";
import { MenuSettingsRecordRepository } from "~/api/features/MenuSettingsRecords/abstractions.js";

class GetMenuSettingsRecordBySystemUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly settingsRecords: MenuSettingsRecordRepository.Interface) {}

    async execute(
        input: UseCaseAbstraction.Input
    ): Promise<Result<UseCaseAbstraction.Output, UseCaseAbstraction.Error>> {
        const result = await this.settingsRecords.get(input.menuId);
        if (result.isFail()) {
            return Result.fail(result.error);
        }
        return Result.ok(result.value);
    }
}

export const GetMenuSettingsRecordBySystemUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetMenuSettingsRecordBySystemUseCaseImpl,
    dependencies: [MenuSettingsRecordRepository]
});
