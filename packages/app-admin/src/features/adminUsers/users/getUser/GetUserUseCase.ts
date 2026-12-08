import { GetUserGateway } from "./abstractions/index.js";
import { GetUserUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { type IGetUserUseCaseParams } from "./abstractions/index.js";
import { type IGetUserUseCaseResult } from "./abstractions/index.js";

class GetUserUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: GetUserGateway.Interface) {}

    async execute(params: IGetUserUseCaseParams): Promise<IGetUserUseCaseResult> {
        return this.gateway.execute(params);
    }
}

export const GetUserUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetUserUseCaseImpl,
    dependencies: [GetUserGateway]
});
