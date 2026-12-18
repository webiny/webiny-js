import { TaskHandler } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { FileImportLimits } from "~/domain/fileImport/FileImportLimits.js";
import { FileImportUrl } from "~/domain/fileImport/FileImportUrl.js";
import type { ImportFileFromUrlTaskInput } from "~/domain/fileImport/types.js";
import type { ImportFileFromUrlTaskOutput } from "~/domain/fileImport/types.js";
import { GetSettingsUseCase } from "~/features/settings/GetSettings/abstractions.js";
import { StoreFileUseCase } from "~/features/file/StoreFile/abstractions.js";
import { RemoteFileDownloader } from "~/features/fileImport/download/abstractions.js";

type RunParams = TaskHandler.RunParams<ImportFileFromUrlTaskInput, ImportFileFromUrlTaskOutput>;
type RunResult = TaskDefinition.Result<ImportFileFromUrlTaskInput, ImportFileFromUrlTaskOutput>;

/**
 * Downloads the file and stores it in File Manager, as whoever started the import: the same
 * permission checks, size settings and upload modifiers apply as to an upload.
 */
class ImportFileFromUrlTaskHandlerImpl implements TaskHandler.Interface<
    ImportFileFromUrlTaskInput,
    ImportFileFromUrlTaskOutput
> {
    constructor(
        private getSettings: GetSettingsUseCase.Interface,
        private downloader: RemoteFileDownloader.Interface,
        private storeFile: StoreFileUseCase.Interface,
        private identityContext: IdentityContext.Interface
    ) {}

    async run({ input, controller }: RunParams): Promise<RunResult> {
        if (controller.runtime.isAborted()) {
            return controller.response.aborted();
        }

        const url = FileImportUrl.parse(input.url);
        if (url.isFail()) {
            return controller.response.error({
                message: url.error.message,
                code: url.error.code
            });
        }

        const settings = await this.getSettings.execute();
        const uploadMaxFileSize = settings.isOk() ? settings.value.uploadMaxFileSize : undefined;
        const limits = FileImportLimits.forUploadMaxFileSize(uploadMaxFileSize);

        const downloaded = await this.downloader.download({
            url: url.value,
            maxBytes: limits.maxBytes,
            timeoutMs: limits.timeoutMs
        });
        if (downloaded.isFail()) {
            return controller.response.error({
                message: downloaded.error.message,
                code: downloaded.error.code
            });
        }

        const storeInput = downloaded.value.toStoreFileInput({
            name: input.name,
            folderId: input.folderId
        });
        // The task runner calls handlers with authorization off; the store step turns it back on,
        // so the importer's own permissions (folder access, own files) decide, as on an upload.
        const stored = await this.identityContext.withAuthorization(() => {
            return this.storeFile.execute(storeInput);
        });
        if (stored.isFail()) {
            return controller.response.error({
                message: `Downloaded the file but couldn't store it: ${stored.error.message}`,
                code: stored.error.code
            });
        }

        return controller.response.done("The file was imported.", {
            fileId: stored.value.file.id,
            url: stored.value.url
        });
    }
}

export const ImportFileFromUrlTaskHandler = TaskHandler.createImplementation({
    implementation: ImportFileFromUrlTaskHandlerImpl,
    dependencies: [GetSettingsUseCase, RemoteFileDownloader, StoreFileUseCase, IdentityContext]
});
