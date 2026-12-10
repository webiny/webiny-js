import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { FileUploadGateway } from "./abstractions.js";
import { UploadFileUseCase as UseCaseAbstraction } from "./abstractions.js";

// Has no repository: it does the repository's job itself.
class UploadFileUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: FileUploadGateway.Interface) {}

    async execute(params: UseCaseAbstraction.Params): UseCaseAbstraction.Return {
        try {
            const file = await this.gateway.upload(params);
            return Result.ok(file);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
    }
}

export const UploadFileUseCase = UseCaseAbstraction.createImplementation({
    implementation: UploadFileUseCaseImpl,
    dependencies: [FileUploadGateway]
});
