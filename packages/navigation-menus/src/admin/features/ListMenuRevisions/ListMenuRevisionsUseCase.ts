import type { MenuRevisionItem } from "~/admin/domain/MenuRevisionItem.js";
import {
    ListMenuRevisionsGateway,
    ListMenuRevisionsUseCase as UseCaseAbstraction
} from "./abstractions.js";

class ListMenuRevisionsUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ListMenuRevisionsGateway.Interface) {}

    async execute(menuId: string): Promise<MenuRevisionItem[]> {
        return this.gateway.execute(menuId);
    }
}

export const ListMenuRevisionsUseCase = UseCaseAbstraction.createImplementation({
    implementation: ListMenuRevisionsUseCaseImpl,
    dependencies: [ListMenuRevisionsGateway]
});
