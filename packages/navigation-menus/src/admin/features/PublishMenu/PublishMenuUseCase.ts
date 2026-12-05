import type { MenuEditToken, MenuWriteResult } from "~/admin/domain/MenuDetails.js";
import { PublishMenuGateway, PublishMenuUseCase as UseCaseAbstraction } from "./abstractions.js";

class PublishMenuUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: PublishMenuGateway.Interface) {}

    async execute(revisionId: string, token: MenuEditToken): Promise<MenuWriteResult> {
        return this.gateway.execute(revisionId, token);
    }
}

export const PublishMenuUseCase = UseCaseAbstraction.createImplementation({
    implementation: PublishMenuUseCaseImpl,
    dependencies: [PublishMenuGateway]
});
