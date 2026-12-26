import { DomainError } from "@webiny/feature/admin";
import { Result } from "@webiny/feature/admin";
import { FileUploadRequest } from "~/admin/domain/FileUploadRequest.js";
import { FileUploadRequestNotFoundError } from "~/admin/domain/errors.js";
import type { FileUploadRequestDto } from "~/admin/domain/types.js";
import { GetFileUploadRequestUseCase as UseCaseAbstraction } from "./abstractions.js";
import { FileUploadRequestGateway } from "./abstractions.js";

// Has no repository: it does the repository's job itself.
class GetFileUploadRequestUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(private gateway: FileUploadRequestGateway.Interface) {}

    async execute(id: string): UseCaseAbstraction.Return {
        let dto: FileUploadRequestDto | null;
        try {
            dto = await this.gateway.get(id);
        } catch (error) {
            return Result.fail(DomainError.from(error));
        }

        if (!dto) {
            return Result.fail(new FileUploadRequestNotFoundError(id));
        }
        return Result.ok(FileUploadRequest.fromDto(dto));
    }
}

export const GetFileUploadRequestUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetFileUploadRequestUseCaseImpl,
    dependencies: [FileUploadRequestGateway]
});
