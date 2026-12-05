import { DeleteMenuGateway, DeleteMenuUseCase as UseCaseAbstraction } from "./abstractions.js";

class DeleteMenuUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: DeleteMenuGateway.Interface) {}

    async execute(menuId: string): Promise<void> {
        await this.gateway.execute(menuId);
    }
}

export const DeleteMenuUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeleteMenuUseCaseImpl,
    dependencies: [DeleteMenuGateway]
});
