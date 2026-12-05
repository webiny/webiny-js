import type { MenuDetails } from "~/admin/domain/MenuDetails.js";
import { GetMenuGateway, GetMenuUseCase as UseCaseAbstraction } from "./abstractions.js";

class GetMenuUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: GetMenuGateway.Interface) {}

    async execute(menuId: string, revision: string): Promise<MenuDetails> {
        return this.gateway.execute(menuId, revision);
    }
}

export const GetMenuUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetMenuUseCaseImpl,
    dependencies: [GetMenuGateway]
});
