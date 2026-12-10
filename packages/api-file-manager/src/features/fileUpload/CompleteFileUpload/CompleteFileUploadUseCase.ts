import { Result } from "@webiny/feature/api";
import { Logger } from "@webiny/api-core/features/logger/index.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import {
    FileNotAuthorizedError,
    InvalidFileKeyError,
    InvalidFileSizeError,
    PendingUploadMismatchError,
    PendingUploadNotFoundError,
    PendingUploadNotUploadedError
} from "~/domain/file/errors.js";
import type { PendingUpload } from "~/domain/pendingUpload/PendingUpload.js";
import { CreateFileUseCase } from "~/features/file/CreateFile/abstractions.js";
import { FileContentsStorage } from "~/features/file/FileContentsStorage/abstractions.js";
import { FileUrlGenerator } from "~/features/file/FileUrlGenerator/abstractions.js";
import { GetPendingUploadRepository } from "~/features/pendingUpload/GetPendingUpload/index.js";
import { UpdatePendingUploadRepository } from "~/features/pendingUpload/UpdatePendingUpload/index.js";
import { DeletePendingUploadRepository } from "~/features/pendingUpload/DeletePendingUpload/index.js";
import { CompleteFileUploadUseCase as UseCaseAbstraction } from "./abstractions.js";

/*
 * Errors CreateFile returns before it writes anything. On any other (a file with that id already
 * exists, or storage failed part way) the file may exist, so the bytes stay its own.
 */
const FileNotStoredErrors = [FileNotAuthorizedError, InvalidFileKeyError, InvalidFileSizeError];

class CompleteFileUploadUseCaseImpl implements UseCaseAbstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private getPendingUpload: GetPendingUploadRepository.Interface,
        private updatePendingUpload: UpdatePendingUploadRepository.Interface,
        private deletePendingUpload: DeletePendingUploadRepository.Interface,
        private storage: FileContentsStorage.Interface,
        private createFile: CreateFileUseCase.Interface,
        private urlGenerator: FileUrlGenerator.Interface,
        private logger: Logger.Interface
    ) {}

    async execute(id: string): UseCaseAbstraction.Return {
        const identity = this.identityContext.getIdentity();

        const found = await this.getPendingUpload.execute(id);
        if (found.isFail()) {
            return Result.fail(found.error);
        }
        const upload = found.value;
        // Someone else's upload is as good as none: its id says nothing about whether it exists.
        if (!upload.isOwnedBy(identity.id)) {
            return Result.fail(new PendingUploadNotFoundError(id));
        }
        if (upload.hasExpired(Date.now())) {
            await this.discard(upload);
            return Result.fail(new PendingUploadNotFoundError(id));
        }

        const stored = await this.storage.stat(upload.key);
        if (stored.isFail()) {
            return Result.fail(stored.error);
        }
        if (!stored.value) {
            return Result.fail(new PendingUploadNotUploadedError(id));
        }
        if (!upload.matches(stored.value)) {
            await this.discard(upload);
            return Result.fail(
                new PendingUploadMismatchError({
                    id,
                    expected: { size: upload.size, type: upload.type },
                    actual: { size: stored.value.size, type: stored.value.contentType }
                })
            );
        }

        /*
         * Marked first, so that whatever happens next, deleting this upload never deletes bytes a
         * file may hold. Only a mark set by this call is cancelled below: an earlier attempt's mark
         * stays, since the file that attempt created may hold the bytes.
         */
        let markedHere: PendingUpload | null = null;
        if (upload.ownsContents) {
            markedHere = upload.startCompleting(Date.now());
            const marked = await this.updatePendingUpload.execute(markedHere);
            if (marked.isFail()) {
                return Result.fail(marked.error);
            }
        }

        // Created as the caller, with File Manager's own permission checks.
        const created = await this.createFile.execute({
            id: upload.fileId,
            key: upload.key,
            name: upload.name,
            size: upload.size,
            type: upload.type,
            location: { folderId: upload.folderId }
        });
        if (created.isFail()) {
            if (markedHere && FileNotStoredErrors.some(type => created.error instanceof type)) {
                await this.cancelCompleting(markedHere);
            }
            return Result.fail(created.error);
        }

        const removed = await this.deletePendingUpload.execute(upload.id);
        if (removed.isFail()) {
            // The file exists. The leftover record is marked, so deleting it later keeps the bytes.
            this.logger.warn(
                { error: removed.error, id: upload.id },
                "Could not delete a completed pending upload."
            );
        }

        const url = await this.urlGenerator.generateUrl(created.value);
        return Result.ok({ file: created.value, url });
    }

    /*
     * Deletes the upload with whatever bytes it stored, unless completing started and a file may
     * hold them. Failures are logged: the record is retried later.
     */
    private async discard(upload: PendingUpload): Promise<void> {
        if (upload.ownsContents) {
            const contents = await this.storage.delete(upload.key);
            if (contents.isFail()) {
                this.logger.warn(
                    { error: contents.error, key: upload.key },
                    "Could not delete the bytes of a discarded pending upload."
                );
                return;
            }
        }
        const record = await this.deletePendingUpload.execute(upload.id);
        if (record.isFail()) {
            this.logger.warn(
                { error: record.error, id: upload.id },
                "Could not delete a discarded pending upload."
            );
        }
    }

    /*
     * The file wasn't created, so the bytes are the upload's again and an expired upload deletes
     * them. If this fails they stay, which costs storage but never a file.
     */
    private async cancelCompleting(upload: PendingUpload): Promise<void> {
        const cancelled = await this.updatePendingUpload.execute(upload.cancelCompleting());
        if (cancelled.isFail()) {
            this.logger.warn(
                { error: cancelled.error, id: upload.id },
                "Could not cancel completing a pending upload."
            );
        }
    }
}

export const CompleteFileUploadUseCase = UseCaseAbstraction.createImplementation({
    implementation: CompleteFileUploadUseCaseImpl,
    dependencies: [
        IdentityContext,
        GetPendingUploadRepository,
        UpdatePendingUploadRepository,
        DeletePendingUploadRepository,
        FileContentsStorage,
        CreateFileUseCase,
        FileUrlGenerator,
        Logger
    ]
});
