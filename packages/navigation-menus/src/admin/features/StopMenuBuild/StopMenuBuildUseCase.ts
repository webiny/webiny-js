import {
    StopMenuBuildGateway,
    StopMenuBuildUseCase as UseCaseAbstraction
} from "./abstractions.js";

class StopMenuBuildUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: StopMenuBuildGateway.Interface) {}

    async execute(menuId: string): Promise<boolean> {
        return this.gateway.execute(menuId);
    }
}

export const StopMenuBuildUseCase = UseCaseAbstraction.createImplementation({
    implementation: StopMenuBuildUseCaseImpl,
    dependencies: [StopMenuBuildGateway]
});
