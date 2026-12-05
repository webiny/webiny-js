import type { MenuBuildStatus } from "~/admin/domain/MenuBuildStatus.js";
import {
    GetMenuBuildStatusGateway,
    GetMenuBuildStatusUseCase as UseCaseAbstraction
} from "./abstractions.js";

class GetMenuBuildStatusUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: GetMenuBuildStatusGateway.Interface) {}

    async execute(menuId: string): Promise<MenuBuildStatus> {
        return this.gateway.execute(menuId);
    }
}

export const GetMenuBuildStatusUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetMenuBuildStatusUseCaseImpl,
    dependencies: [GetMenuBuildStatusGateway]
});
