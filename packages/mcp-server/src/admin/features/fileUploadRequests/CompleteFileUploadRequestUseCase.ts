import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { FileUploadRequest } from "~/admin/domain/FileUploadRequest.js";
import type { FileUploadRequestDto } from "~/admin/domain/types.js";
import { CompleteFileUploadRequestUseCase as UseCaseAbstraction } from "./abstractions.js";
import { FileUploadRequestGateway } from "./abstractions.js";

// Has no repository: it does the repository's job itself.
class CompleteFileUploadRequestUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: FileUploadRequestGateway.Interface) {}

    async execute(id: string, fileId: string): UseCaseAbstraction.Return {
        let dto: FileUploadRequestDto;
        try {
            dto = await this.gateway.complete(id, fileId);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }
        return Result.ok(FileUploadRequest.fromDto(dto));
    }
}

export const CompleteFileUploadRequestUseCase = UseCaseAbstraction.createImplementation({
    implementation: CompleteFileUploadRequestUseCaseImpl,
    dependencies: [FileUploadRequestGateway]
});
