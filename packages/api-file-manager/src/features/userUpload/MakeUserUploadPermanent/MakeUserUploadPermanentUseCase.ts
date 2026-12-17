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
        const permanentKey = UserUploadFolder.permanentKeyFor(input.key, purpose.name);
        if (!permanentKey || !UserUploadFolder.isOwnedBy(input.key, owner)) {
            return Result.fail(new UserUploadNotFoundError(input.key));
        }

        // Made permanent before, by an earlier save of the same form.
        const stored = await this.deliveryMetadata.isStoredFor(permanentKey);
        if (stored.isFail()) {
            return Result.fail(stored.error);
        }
        if (stored.value) {
            return this.toPermanentUpload(permanentKey);
        }

        const read = await this.storage.read(input.key);
        if (read.isFail()) {
            return Result.fail(read.error);
        }
        if (!read.value) {
            return Result.fail(new UserUploadNotFoundError(input.key));
        }
        const contents = read.value;

        const segments = permanentKey.split("/");
        const id = segments[3];
        const name = segments.slice(4).join("/");
        const type = FileMimeType.fromName(name).toString();
        if (!purpose.accepts(type) || contents.byteLength > purpose.maxFileSize) {
            const error = new UserUploadValidationError(
                `The file "${name}" can't be kept as "${purpose.name}".`,
                purpose.name
            );
            return Result.fail(error);
        }

        const put = await this.storage.put({ key: permanentKey, contents, contentType: type });
        // The file is there when an earlier attempt stopped before writing the delivery record.
        if (put.isFail() && put.error.code !== "FileManager/File/AlreadyExistsError") {
            return Result.fail(put.error);
        }

        const file: FileData = { id, key: permanentKey, name, type, size: contents.byteLength };
        const written = await this.deliveryMetadata.write(file);
        if (written.isFail()) {
            return Result.fail(written.error);
        }

        // A temporary file that stays is deleted with the other temporary uploads.
        await this.storage.delete(input.key);

        return this.toPermanentUpload(permanentKey);
    }

    private async toPermanentUpload(key: string): Abstraction.Return {
        const prefix = await this.urlPrefix.getPrefix();
        return Result.ok({ key, url: prefix + key });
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
