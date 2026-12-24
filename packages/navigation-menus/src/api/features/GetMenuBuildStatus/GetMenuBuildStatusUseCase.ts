import { Result } from "@webiny/feature/api";
import { GetMenuBuildStatusUseCase as UseCaseAbstraction } from "./abstractions.js";
import { GetMenuUseCase } from "~/api/features/GetMenu/abstractions/index.js";
import { GetMenuBuildStatusBySystemUseCase } from "~/api/features/GetMenuBuildStatusBySystem/abstractions.js";

class GetMenuBuildStatusUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private readonly getMenu: GetMenuUseCase.Interface,
        private readonly getBuildStatus: GetMenuBuildStatusBySystemUseCase.Interface
    ) {}

    async execute(
        input: UseCaseAbstraction.Input
    ): Promise<Result<UseCaseAbstraction.Output, UseCaseAbstraction.Error>> {
        const detailsResult = await this.getMenu.execute({ menuId: input.menuId });
        if (detailsResult.isFail()) {
            return Result.fail(detailsResult.error);
        }
        const { menu, group } = detailsResult.value;

        const statusResult = await this.getBuildStatus.execute({ menu, group });
        if (statusResult.isFail()) {
            return Result.fail(statusResult.error);
        }
        return Result.ok(statusResult.value);
    }
}

export const GetMenuBuildStatusUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetMenuBuildStatusUseCaseImpl,
    dependencies: [GetMenuUseCase, GetMenuBuildStatusBySystemUseCase]
});
