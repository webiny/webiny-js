import { CreateUserGateway } from "./abstractions/index.js";
import { CreateUserUseCase as UseCaseAbstraction } from "./abstractions/index.js";
import { type ICreateUserUseCaseParams } from "./abstractions/index.js";
import { type ICreateUserUseCaseResult } from "./abstractions/index.js";

class CreateUserUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private readonly gateway: CreateUserGateway.Interface) {}

    async execute(params: ICreateUserUseCaseParams): Promise<ICreateUserUseCaseResult> {
        return this.gateway.execute(params);
    }
}

export const CreateUserUseCase = UseCaseAbstraction.createImplementation({
    implementation: CreateUserUseCaseImpl,
    dependencies: [CreateUserGateway]
});
