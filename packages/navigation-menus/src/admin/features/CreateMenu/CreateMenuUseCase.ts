import { CreateMenuGateway, CreateMenuUseCase as UseCaseAbstraction } from "./abstractions.js";
import type { CreateMenuInput } from "./abstractions.js";

class CreateMenuUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: CreateMenuGateway.Interface) {}

    async execute(input: CreateMenuInput): Promise<string> {
        return this.gateway.execute(input);
    }
}

export const CreateMenuUseCase = UseCaseAbstraction.createImplementation({
    implementation: CreateMenuUseCaseImpl,
    dependencies: [CreateMenuGateway]
});
