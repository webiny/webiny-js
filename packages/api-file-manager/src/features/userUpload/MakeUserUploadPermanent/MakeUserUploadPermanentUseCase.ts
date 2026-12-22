import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { FileContentsStorage } from "~/features/file/FileContentsStorage/index.js";
import { FileUrlPrefixProvider } from "~/features/file/FileUrlGenerator/abstractions.js";
import { UserUploadDeliveryMetadata } from "~/features/userUpload/DeliveryMetadata/abstractions.js";
import { UserUploadPurpose } from "~/features/userUpload/UserUploadPurpose/index.js";
import type { FileData } from "~/features/upload/types.js";
import { FileMimeType } from "~/domain/file/FileMimeType.js";
import { UserUploadOwner } from "~/domain/userUpload/UserUploadOwner.js";
import { UserUploadFolder } from "~/domain/userUpload/UserUploadFolder.js";
import type { PermanentUploadKey } from "~/domain/userUpload/PermanentUploadKey.js";
import { UserUploadNotAuthenticatedError } from "~/domain/userUpload/errors.js";
import { UserUploadNotFoundError } from "~/domain/userUpload/errors.js";
import { UserUploadValidationError } from "~/domain/userUpload/errors.js";
import { MakeUserUploadPermanentUseCase as Abstraction } from "./abstractions.js";

class MakeUserUploadPermanentUseCaseImpl implements Abstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private purposes: UserUploadPurpose.Interface[],
        private storage: FileContentsStorage.Interface,
        private deliveryMetadata: UserUploadDeliveryMetadata.Interface,
        private urlPrefix: FileUrlPrefixProvider.Interface
    ) {}

    async execute(input: Abstraction.Input): Abstraction.Return {
        const identity = this.identityContext.getIdentity();
        if (!identity || identity.isAnonymous()) {
            return Result.fail(new UserUploadNotAuthenticatedError());
        }

        const purpose = this.purposes.find(candidate => candidate.name === input.purpose);
        if (!purpose) {
            const error = new UserUploadValidationError(
                `There is no upload purpose named "${input.purpose}".`,
                input.purpose
            );
            return Result.fail(error);
        }

        // Only the uploader may keep a temporary file. The owner is in the key.
        const owner = UserUploadOwner.fromIdentityId(identity.id);
        const permanent = UserUploadFolder.permanentKeyFor(input.key, purpose.name);
        if (!permanent || !UserUploadFolder.isOwnedBy(input.key, owner)) {
            return Result.fail(new UserUploadNotFoundError(input.key));
        }

        // Made permanent before, by an earlier save of the same form.
        const keptBefore = await this.isKept(permanent);
        if (keptBefore.isFail()) {
            return Result.fail(keptBefore.error);
        }
        if (keptBefore.value) {
            return this.toPermanentUpload(permanent);
        }

        const read = await this.storage.read(input.key);
        if (read.isFail()) {
            return Result.fail(read.error);
        }
        if (!read.value) {
            // An overlapping save of the same form may have moved it a moment ago.
            const keptMeanwhile = await this.isKept(permanent);
            if (keptMeanwhile.isOk() && keptMeanwhile.value) {
                return this.toPermanentUpload(permanent);
            }
            return Result.fail(new UserUploadNotFoundError(input.key));
        }
        const contents = read.value;

        // Checked again: a temporary upload may come from another purpose, like a chat attachment.
        const type = FileMimeType.fromName(permanent.name).toString();
        if (!purpose.accepts(type) || contents.byteLength > purpose.maxFileSize) {
            const error = new UserUploadValidationError(
                `The file "${permanent.name}" can't be kept as "${purpose.name}".`,
                purpose.name
            );
            return Result.fail(error);
        }

        const put = await this.storage.put({ key: permanent.key, contents, contentType: type });
        // The file is there when an earlier attempt stopped before writing the delivery record.
        if (put.isFail() && put.error.code !== "FileManager/File/AlreadyExistsError") {
            return Result.fail(put.error);
        }

        const file: FileData = {
            id: permanent.id,
            key: permanent.key,
            name: permanent.name,
            type,
            size: contents.byteLength
        };
        const written = await this.deliveryMetadata.write(file);
        if (written.isFail()) {
            return Result.fail(written.error);
        }

        // A temporary file that stays is deleted with the other temporary uploads.
        await this.storage.delete(input.key);

        return this.toPermanentUpload(permanent);
    }

    private async isKept(permanent: PermanentUploadKey) {
        return this.deliveryMetadata.isStoredFor(permanent.key);
    }

    private async toPermanentUpload(permanent: PermanentUploadKey): Abstraction.Return {
        const prefix = await this.urlPrefix.getPrefix();
        return Result.ok({ key: permanent.key, url: prefix + permanent.key });
    }
}

export const MakeUserUploadPermanentUseCaseImplementation = Abstraction.createImplementation({
    implementation: MakeUserUploadPermanentUseCaseImpl,
    dependencies: [
        IdentityContext,
        [UserUploadPurpose, { multiple: true }],
        FileContentsStorage,
        UserUploadDeliveryMetadata,
        FileUrlPrefixProvider
    ]
});
