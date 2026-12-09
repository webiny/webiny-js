import { Result } from "@webiny/feature/api";
import { mdbid } from "@webiny/utils";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { GetSettingsUseCase } from "~/features/settings/GetSettings/abstractions.js";
import { GetUploadPayloadUseCase } from "~/features/upload/GetUploadPayload/index.js";
import { UserUploadPurpose } from "~/features/userUpload/UserUploadPurpose/index.js";
import { FileKey } from "~/features/upload/utils/FileKey.js";
import type { FileData } from "~/features/upload/types.js";
import type { FileManagerSettings } from "~/domain/settings/types.js";
import { FileMimeType } from "~/domain/file/FileMimeType.js";
import { FilePersistenceError } from "~/domain/file/errors.js";
import { UserUploadOwner } from "~/domain/userUpload/UserUploadOwner.js";
import { UserUploadFolder } from "~/domain/userUpload/UserUploadFolder.js";
import { UserUploadNotAuthenticatedError } from "~/domain/userUpload/errors.js";
import { UserUploadValidationError } from "~/domain/userUpload/errors.js";
import { GetUserUploadPayloadUseCase as Abstraction } from "./abstractions.js";

class GetUserUploadPayloadUseCaseImpl implements Abstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private purposes: UserUploadPurpose.Interface[],
        private getSettings: GetSettingsUseCase.Interface,
        private getUploadPayload: GetUploadPayloadUseCase.Interface
    ) {}

    async execute(input: Abstraction.Input): Abstraction.Return {
        // Anyone signed in may upload, but only into their own folder: the folder is the permission.
        const identity = this.identityContext.getIdentity();
        if (!identity || identity.isAnonymous()) {
            return Result.fail(new UserUploadNotAuthenticatedError());
        }

        const purpose = this.purposes.find(candidate => candidate.name === input.purpose);
        if (!purpose) {
            return Result.fail(
                new UserUploadValidationError(
                    `There is no upload purpose named "${input.purpose}".`,
                    input.purpose
                )
            );
        }

        const type = input.type || FileMimeType.fromName(input.name).toString();
        if (!purpose.accepts(type)) {
            return Result.fail(
                new UserUploadValidationError(
                    `A file of type "${type}" can't be uploaded here.`,
                    purpose.name
                )
            );
        }

        // Checked here for a clear error. The storage enforces the limit on the real upload.
        if (!(input.size > 0) || input.size > purpose.maxFileSize) {
            return Result.fail(
                new UserUploadValidationError(
                    `The file must be larger than 0 and at most ${purpose.maxFileSize} bytes.`,
                    purpose.name
                )
            );
        }

        const owner = UserUploadOwner.fromIdentityId(identity.id);
        const folder = UserUploadFolder.for({ owner, purpose, now: new Date() });
        const id = mdbid();
        const fileKey = new FileKey({
            id,
            name: input.name,
            type,
            size: input.size,
            keyPrefix: folder.toString()
        });
        const file: FileData = {
            id,
            key: fileKey.toString(),
            name: input.name,
            type,
            size: input.size
        };

        const settingsResult = await this.getSettings.execute();
        if (settingsResult.isFail()) {
            return Result.fail(new FilePersistenceError(settingsResult.error));
        }
        /*
         * The payload carries File Manager's upload limits. The purpose's own limit narrows the
         * largest size, so the storage refuses a bigger file even when the client lied about its size.
         */
        const settings: FileManagerSettings = { ...settingsResult.value };
        const fileManagerLimit = settings.uploadMaxFileSize;
        if (!Number.isFinite(fileManagerLimit) || fileManagerLimit > purpose.maxFileSize) {
            settings.uploadMaxFileSize = purpose.maxFileSize;
        }

        try {
            const payload = await this.getUploadPayload.execute(file, settings);
            return Result.ok(payload);
        } catch (error) {
            const cause = error instanceof Error ? error : new Error(String(error));
            return Result.fail(new FilePersistenceError(cause));
        }
    }
}

export const GetUserUploadPayloadUseCaseImplementation = Abstraction.createImplementation({
    implementation: GetUserUploadPayloadUseCaseImpl,
    dependencies: [
        IdentityContext,
        [UserUploadPurpose, { multiple: true }],
        GetSettingsUseCase,
        GetUploadPayloadUseCase
    ]
});
