import { Result } from "@webiny/feature/api";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import {
    FileNotAuthorizedError,
    FilePersistenceError,
    InvalidFileKeyError,
    InvalidFileSizeError,
    PendingUploadLimitError
} from "~/domain/file/errors.js";
import { FolderId } from "~/domain/file/FolderId.js";
import { PendingUpload } from "~/domain/pendingUpload/PendingUpload.js";
import { UploadForm } from "~/domain/pendingUpload/UploadForm.js";
import type { FileManagerSettings } from "~/domain/settings/types.js";
import type { FileData } from "~/features/upload/types.js";
import { FmPermissions } from "~/features/shared/abstractions.js";
import { GetSettingsUseCase } from "~/features/settings/GetSettings/abstractions.js";
import { GetUploadPayloadUseCase } from "~/features/upload/GetUploadPayload/index.js";
import { FileContentsStorage } from "~/features/file/FileContentsStorage/abstractions.js";
import { FileNormalizer } from "~/features/upload/utils/FileNormalizer.js";
import { createModifierFromPlugins } from "~/features/upload/utils/FileUploadModifier.js";
import { FileUploadModifier } from "~/features/upload/utils/FileUploadModifier.js";
import { CreatePendingUploadRepository } from "~/features/pendingUpload/CreatePendingUpload/index.js";
import { DeletePendingUploadRepository } from "~/features/pendingUpload/DeletePendingUpload/index.js";
import { ListPendingUploadsRepository } from "~/features/pendingUpload/ListPendingUploads/index.js";
import { CreateFileUploadUseCase as UseCaseAbstraction } from "./abstractions.js";

const LIFETIME_SECONDS = PendingUpload.LIFETIME_MS / 1000;

class CreateFileUploadUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private permissions: FmPermissions.Interface,
        private identityContext: IdentityContext.Interface,
        private getSettings: GetSettingsUseCase.Interface,
        private getUploadPayload: GetUploadPayloadUseCase.Interface,
        private storage: FileContentsStorage.Interface,
        private createPendingUpload: CreatePendingUploadRepository.Interface,
        private deletePendingUpload: DeletePendingUploadRepository.Interface,
        private listPendingUploads: ListPendingUploadsRepository.Interface,
        private modifiers: FileUploadModifier.Interface[],
        private logger: Logger.Interface
    ) {}

    async execute(input: UseCaseAbstraction.Input): UseCaseAbstraction.Return {
        if (!(await this.permissions.canCreate("file"))) {
            return Result.fail(new FileNotAuthorizedError());
        }
        const identity = this.identityContext.getIdentity();

        const settings = await this.getSettings.execute();
        if (settings.isFail()) {
            return Result.fail(FilePersistenceError.fromUnknown(settings.error));
        }
        const { uploadMinFileSize, uploadMaxFileSize } = settings.value;
        if (input.size < uploadMinFileSize || input.size > uploadMaxFileSize) {
            return Result.fail(
                new InvalidFileSizeError({
                    size: input.size,
                    minSize: uploadMinFileSize,
                    maxSize: uploadMaxFileSize
                })
            );
        }

        const now = Date.now();
        const open = await this.removeExpiredAndCountOpen(identity.id, now);
        if (open.isFail()) {
            return Result.fail(open.error);
        }
        if (open.value >= PendingUpload.OPEN_LIMIT) {
            return Result.fail(new PendingUploadLimitError({ limit: PendingUpload.OPEN_LIMIT }));
        }

        const file = await this.normalize(input);
        if (file.isFail()) {
            return Result.fail(file.error);
        }

        const form = await this.requestForm(file.value, settings.value);
        if (form.isFail()) {
            return Result.fail(form.error);
        }

        const upload = PendingUpload.create({
            file: file.value,
            folderId: FolderId.from(input.folderId).toString(),
            createdById: identity.id,
            now
        });
        const created = await this.createPendingUpload.execute(upload);
        if (created.isFail()) {
            return Result.fail(created.error);
        }

        return Result.ok({ upload, form: form.value });
    }

    /*
     * Expired uploads are deleted with whatever their client stored, unless a file may own it; a
     * failed delete is logged and left for the next try rather than blocking a new upload.
     */
    private async removeExpiredAndCountOpen(
        identityId: string,
        now: number
    ): Promise<Result<number, FilePersistenceError>> {
        const uploads = await this.listPendingUploads.execute(identityId);
        if (uploads.isFail()) {
            return Result.fail(uploads.error);
        }

        let open = 0;
        for (const upload of uploads.value) {
            if (!upload.hasExpired(now)) {
                open++;
                continue;
            }

            // Once completing started, the bytes may be a file's: only the record goes.
            if (upload.ownsContents) {
                const contents = await this.storage.delete(upload.key);
                if (contents.isFail()) {
                    this.logger.warn(
                        { error: contents.error, key: upload.key },
                        "Could not delete the bytes of an expired pending upload."
                    );
                    continue;
                }
            }
            const record = await this.deletePendingUpload.execute(upload.id);
            if (record.isFail()) {
                this.logger.warn(
                    { error: record.error, id: upload.id },
                    "Could not delete an expired pending upload."
                );
            }
        }
        return Result.ok(open);
    }

    // The same id and key an Admin upload gets, with the registered upload modifiers.
    private async normalize(
        input: UseCaseAbstraction.Input
    ): Promise<Result<FileData, InvalidFileKeyError | FilePersistenceError>> {
        const modifier = createModifierFromPlugins(this.modifiers);
        const normalizer = new FileNormalizer(modifier);
        try {
            const file = await normalizer.normalizeFile({
                name: input.name,
                type: input.type ?? "",
                size: input.size
            });
            return Result.ok(file);
        } catch (error) {
            if (error instanceof InvalidFileKeyError) {
                return Result.fail(error);
            }
            return Result.fail(FilePersistenceError.fromUnknown(error));
        }
    }

    private async requestForm(
        file: FileData,
        settings: FileManagerSettings
    ): Promise<Result<UploadForm, FilePersistenceError>> {
        try {
            const payload = await this.getUploadPayload.execute(file, settings, {
                expiresIn: LIFETIME_SECONDS
            });
            return Result.ok(UploadForm.fromPayload(payload.data));
        } catch (error) {
            return Result.fail(FilePersistenceError.fromUnknown(error));
        }
    }
}

export const CreateFileUploadUseCase = UseCaseAbstraction.createImplementation({
    implementation: CreateFileUploadUseCaseImpl,
    dependencies: [
        FmPermissions,
        IdentityContext,
        GetSettingsUseCase,
        GetUploadPayloadUseCase,
        FileContentsStorage,
        CreatePendingUploadRepository,
        DeletePendingUploadRepository,
        ListPendingUploadsRepository,
        [FileUploadModifier, { multiple: true }],
        Logger
    ]
});
