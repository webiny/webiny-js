import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { FileImportNotFoundError } from "~/domain/fileImport/errors.js";
import { GetFileUseCase } from "~/features/file/GetFile/abstractions.js";
import { FileUrlGenerator } from "~/features/file/FileUrlGenerator/abstractions.js";
import { FileImportRepository } from "~/features/fileImport/repository/abstractions.js";
import { GetFileImportUseCase as UseCaseAbstraction } from "./abstractions.js";

class GetFileImportUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private repository: FileImportRepository.Interface,
        private getFile: GetFileUseCase.Interface,
        private fileUrlGenerator: FileUrlGenerator.Interface
    ) {}

    async execute(id: string): UseCaseAbstraction.Return {
        const loaded = await this.repository.get(id);
        if (loaded.isFail()) {
            return Result.fail(loaded.error);
        }

        const fileImport = loaded.value;
        const identity = this.identityContext.getIdentity();
        if (!fileImport.isStartedBy(identity.id)) {
            return Result.fail(new FileImportNotFoundError(id));
        }

        if (fileImport.status === "running") {
            return Result.ok({ id, status: "running" });
        }

        const fileId = fileImport.fileId;
        if (fileImport.status === "failed" || !fileId) {
            return Result.ok({ id, status: "failed", error: fileImport.errorMessage });
        }

        const file = await this.getFile.execute(fileId);
        if (file.isFail()) {
            return Result.fail(file.error);
        }

        const url = await this.fileUrlGenerator.generateUrl(file.value);
        return Result.ok({
            id,
            status: "done",
            file: {
                id: file.value.id,
                name: file.value.name,
                type: file.value.type,
                size: file.value.size,
                url
            }
        });
    }
}

export const GetFileImportUseCase = UseCaseAbstraction.createImplementation({
    implementation: GetFileImportUseCaseImpl,
    dependencies: [IdentityContext, FileImportRepository, GetFileUseCase, FileUrlGenerator]
});
