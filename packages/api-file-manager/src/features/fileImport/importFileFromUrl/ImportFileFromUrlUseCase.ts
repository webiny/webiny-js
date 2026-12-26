import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { FileNotAuthorizedError } from "~/domain/file/errors.js";
import { FileImportLimits } from "~/domain/fileImport/FileImportLimits.js";
import { FileImportUrl } from "~/domain/fileImport/FileImportUrl.js";
import { FileImportLimitReachedError } from "~/domain/fileImport/errors.js";
import { FmPermissions } from "~/features/shared/abstractions.js";
import { FileImportRepository } from "~/features/fileImport/repository/abstractions.js";
import { ImportFileFromUrlUseCase as UseCaseAbstraction } from "./abstractions.js";

class ImportFileFromUrlUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private permissions: FmPermissions.Interface,
        private identityContext: IdentityContext.Interface,
        private repository: FileImportRepository.Interface
    ) {}

    async execute(input: UseCaseAbstraction.Input): UseCaseAbstraction.Return {
        if (!(await this.permissions.canCreate("file"))) {
            return Result.fail(new FileNotAuthorizedError());
        }

        const url = FileImportUrl.parse(input.url);
        if (url.isFail()) {
            return Result.fail(url.error);
        }

        const identity = this.identityContext.getIdentity();
        const active = await this.repository.listActive(identity.id);
        if (active.isFail()) {
            return Result.fail(active.error);
        }
        if (active.value.length >= FileImportLimits.MAX_ACTIVE_PER_USER) {
            return Result.fail(
                new FileImportLimitReachedError(FileImportLimits.MAX_ACTIVE_PER_USER)
            );
        }

        const started = await this.repository.start({
            url: url.value.toString(),
            name: input.name,
            folderId: input.folderId
        });
        if (started.isFail()) {
            return Result.fail(started.error);
        }

        return Result.ok({ id: started.value.id, status: started.value.status });
    }
}

export const ImportFileFromUrlUseCase = UseCaseAbstraction.createImplementation({
    implementation: ImportFileFromUrlUseCaseImpl,
    dependencies: [FmPermissions, IdentityContext, FileImportRepository]
});
