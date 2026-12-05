import type { MenuEditToken, MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import {
    UnpublishMenuGateway,
    UnpublishMenuUseCase as UseCaseAbstraction
} from "./abstractions.js";

class UnpublishMenuUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: UnpublishMenuGateway.Interface) {}

    async execute(menuId: string, token: MenuEditToken): Promise<MenuWriteResult> {
        return this.gateway.execute(menuId, token);
    }
}

export const UnpublishMenuUseCase = UseCaseAbstraction.createImplementation({
    implementation: UnpublishMenuUseCaseImpl,
    dependencies: [UnpublishMenuGateway]
});
