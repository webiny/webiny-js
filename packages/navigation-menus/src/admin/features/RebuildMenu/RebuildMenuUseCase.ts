import { RebuildMenuGateway, RebuildMenuUseCase as UseCaseAbstraction } from "./abstractions.js";

class RebuildMenuUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: RebuildMenuGateway.Interface) {}

    async execute(menuId: string): Promise<boolean> {
        return this.gateway.execute(menuId);
    }
}

export const RebuildMenuUseCase = UseCaseAbstraction.createImplementation({
    implementation: RebuildMenuUseCaseImpl,
    dependencies: [RebuildMenuGateway]
});
