import { ForceUnlockUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ForceUnlockGateway } from "./abstractions.js";
import { type IForceUnlockParams } from "./abstractions.js";

class ForceUnlockUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ForceUnlockGateway.Interface) {}

    async execute(params: IForceUnlockParams) {
        return this.gateway.execute(params);
    }
}

export const ForceUnlockUseCase = UseCaseAbstraction.createImplementation({
    implementation: ForceUnlockUseCaseImpl,
    dependencies: [ForceUnlockGateway]
});
