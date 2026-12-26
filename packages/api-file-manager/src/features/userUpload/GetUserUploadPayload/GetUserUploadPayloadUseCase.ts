import { Result } from "@webiny/feature/api";
import { mdbid } from "@webiny/utils";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { GetSettingsUseCase } from "~/features/settings/GetSettings/abstractions.js";
import { GetUploadPayloadUseCase } from "~/features/upload/GetUploadPayload/index.js";
import { FileUrlPrefixProvider } from "~/features/file/FileUrlGenerator/abstractions.js";
import { UserUploadDeliveryMetadata } from "~/features/userUpload/DeliveryMetadata/abstractions.js";
import { UserUploadPurpose } from "~/features/userUpload/UserUploadPurpose/index.js";
import { FileKey } from "~/features/upload/utils/FileKey.js";
import type { FileData } from "~/features/upload/types.js";
import { UploadSizeRange } from "~/domain/upload/UploadSizeRange.js";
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
        private getUploadPayload: GetUploadPayloadUseCase.Interface,
        private urlPrefix: FileUrlPrefixProvider.Interface,
        private deliveryMetadata: UserUploadDeliveryMetadata.Interface
    ) {}

    async execute(input: Abstraction.Input): Abstraction.Return {
        // Anyone signed in may upload, but only into their own folder: the folder is the permission.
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

        const type = input.type || FileMimeType.fromName(input.name).toString();
        if (!purpose.accepts(type)) {
            const error = new UserUploadValidationError(
                `A file of type "${type}" can't be uploaded here.`,
                purpose.name
            );
            return Result.fail(error);
        }

        const settingsResult = await this.getSettings.execute();
        if (settingsResult.isFail()) {
            return Result.fail(new FilePersistenceError(settingsResult.error));
        }
        const settings = settingsResult.value;

        /*
         * File Manager's upload limits, narrowed by the purpose's own. Checked here for a clear
         * error; the payload carries the same range, so storage refuses a file of another size
         * even when the client lied about it.
         */
        const sizeRange = UploadSizeRange.from(settings, purpose.maxFileSize);
        if (!(input.size > 0) || !sizeRange.contains(input.size)) {
            const error = new UserUploadValidationError(
                `The file must be larger than 0, at least ${sizeRange.min} and at most ${sizeRange.max} bytes.`,
                purpose.name
            );
            return Result.fail(error);
        }

        const owner = UserUploadOwner.fromIdentityId(identity.id);
        const folder = UserUploadFolder.for({ owner, purpose, now: new Date() });
        const id = mdbid();
        /*
         * A permanent upload's key ends up in its URL as is. Asset delivery decodes the path with
         * `decodeURI`, which leaves `%23` and `%3F` encoded, so `#`, `?` and `%` are dropped from
         * the key. The file keeps its name.
         */
        const keyName = input.name.replace(/[#?%]/g, "");
        const fileKey = new FileKey({
            id,
            name: keyName,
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

        try {
            const payload = await this.getUploadPayload.execute(file, settings, {
                maxFileSize: purpose.maxFileSize
            });
            /*
             * A permanent upload is delivered by URL like any other file. Asset delivery finds it
             * through its metadata, written now, before the bytes arrive: until then it answers 404.
             * Known gap: if the bytes never arrive, nothing deletes this metadata.
             */
            let url: string | null = null;
            if (!purpose.temporary) {
                const written = await this.deliveryMetadata.write(payload.file);
                if (written.isFail()) {
                    return Result.fail(written.error);
                }
                const prefix = await this.urlPrefix.getPrefix();
                url = prefix + payload.file.key;
            }
            const userUploadPayload: Abstraction.Payload = {
                data: payload.data,
                file: { ...payload.file, url }
            };
            return Result.ok(userUploadPayload);
        } catch (error) {
            let cause: Error;
            if (error instanceof Error) {
                cause = error;
            } else {
                const message = String(error);
                cause = new Error(message);
            }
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
        GetUploadPayloadUseCase,
        FileUrlPrefixProvider,
        UserUploadDeliveryMetadata
    ]
});
