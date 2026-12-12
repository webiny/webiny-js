import { Result } from "@webiny/feature/api";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { FileContentsStorage } from "~/features/file/FileContentsStorage/index.js";
import { UserUploadOwner } from "~/domain/userUpload/UserUploadOwner.js";
import { UserUploadFolder } from "~/domain/userUpload/UserUploadFolder.js";
import { UserUploadNotAuthenticatedError } from "~/domain/userUpload/errors.js";
import { UserUploadNotFoundError } from "~/domain/userUpload/errors.js";
import { GetUserUploadContentsUseCase as Abstraction } from "./abstractions.js";

class GetUserUploadContentsUseCaseImpl implements Abstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private storage: FileContentsStorage.Interface
    ) {}

    async execute(input: Abstraction.Input): Abstraction.Return {
        const identity = this.identityContext.getIdentity();
        if (!identity || identity.isAnonymous()) {
            return Result.fail(new UserUploadNotAuthenticatedError());
        }

        // The owner is in the key, so the key alone says whether the caller may read it.
        const owner = UserUploadOwner.fromIdentityId(identity.id);
        if (!UserUploadFolder.isOwnedBy(input.key, owner)) {
            return Result.fail(new UserUploadNotFoundError(input.key));
        }

        const read = await this.storage.read(input.key);
        if (read.isFail()) {
            return Result.fail(read.error);
        }
        if (!read.value) {
            return Result.fail(new UserUploadNotFoundError(input.key));
        }

        return Result.ok({ key: input.key, contents: read.value });
    }
}

export const GetUserUploadContentsUseCaseImplementation = Abstraction.createImplementation({
    implementation: GetUserUploadContentsUseCaseImpl,
    dependencies: [IdentityContext, FileContentsStorage]
});
