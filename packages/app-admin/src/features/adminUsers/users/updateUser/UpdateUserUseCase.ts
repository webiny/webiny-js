import { UpdateUserGateway } from "./abstractions/index.js";
import { UpdateUserUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { type IUpdateUserUseCaseParams } from "./abstractions/index.js";
import { type IUpdateUserUseCaseResult } from "./abstractions/index.js";

class UpdateUserUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: UpdateUserGateway.Interface) {}

    async execute(params: IUpdateUserUseCaseParams): Promise<IUpdateUserUseCaseResult> {
        return this.gateway.execute(params);
    }
}

export const UpdateUserUseCase = UseCaseAbstraction.createImplementation({
    implementation: UpdateUserUseCaseImpl,
    dependencies: [UpdateUserGateway]
});
