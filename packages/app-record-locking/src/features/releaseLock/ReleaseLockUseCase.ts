import { ReleaseLockUseCase as UseCaseAbstraction } from "./abstractions.js";
import { ReleaseLockGateway } from "./abstractions.js";
import { type IReleaseLockParams } from "./abstractions.js";

class ReleaseLockUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: ReleaseLockGateway.Interface) {}

    async execute(params: IReleaseLockParams) {
        return this.gateway.execute(params);
    }
}

export const ReleaseLockUseCase = UseCaseAbstraction.createImplementation({
    implementation: ReleaseLockUseCaseImpl,
    dependencies: [ReleaseLockGateway]
});
