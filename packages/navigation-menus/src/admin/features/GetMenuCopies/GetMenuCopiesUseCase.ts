import type { MenuCopiesData } from "~/admin/domain/MenuCopiesData.js";
import {
    GetMenuCopiesGateway,
    GetMenuCopiesUseCase as UseCaseAbstraction
} from "./abstractions.js";

class GetMenuCopiesUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: GetMenuCopiesGateway.Interface) {}

    async execute(menuId: string): Promise<MenuCopiesData> {
        return this.gateway.execute(menuId);
    }
}

export const GetMenuCopiesUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetMenuCopiesUseCaseImpl,
    dependencies: [GetMenuCopiesGateway]
});
