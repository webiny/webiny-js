import {
    DeleteMenuRevisionGateway,
    DeleteMenuRevisionUseCase as UseCaseAbstraction
} from "./abstractions.js";

class DeleteMenuRevisionUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: DeleteMenuRevisionGateway.Interface) {}

    async execute(revisionId: string): Promise<boolean> {
        return this.gateway.execute(revisionId);
    }
}

export const DeleteMenuRevisionUseCase = UseCaseAbstraction.createImplementation({
    implementation: DeleteMenuRevisionUseCaseImpl,
    dependencies: [DeleteMenuRevisionGateway]
});
