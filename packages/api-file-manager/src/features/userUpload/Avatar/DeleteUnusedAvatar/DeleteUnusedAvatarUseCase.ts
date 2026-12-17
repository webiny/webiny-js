import { Result } from "@webiny/feature/api";
import { FindUserRecordsUseCase } from "@webiny/api-core/features/users/FindUserRecords/index.js";
import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { DeletePermanentUserUploadUseCase } from "~/features/userUpload/DeletePermanentUserUpload/index.js";
import { DeleteUnusedAvatarUseCase as Abstraction } from "./abstractions.js";

class DeleteUnusedAvatarUseCaseImpl implements Abstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private findUserRecords: FindUserRecordsUseCase.Interface,
        private deleteUpload: DeletePermanentUserUploadUseCase.Interface
    ) {}

    async execute({ user, avatar }: Abstraction.Params): Abstraction.Return {
        // An admin who uploads an avatar for someone else owns it. A key copied from another
        // user's avatar is not theirs to delete.
        const identity = this.identityContext.getIdentity();
        if (!avatar.isUploadedByAnyOf([user.id, identity.id])) {
            return Result.ok();
        }

        // Exhaustive, because records written before the user-to-tenant index are missing from it.
        const records = await this.findUserRecords.execute(user.id, { exhaustive: true });
        if (records.isFail()) {
            return Result.fail(records.error);
        }
        if (avatar.isUsedOutside(user.tenant, records.value)) {
            return Result.ok();
        }

        return this.deleteUpload.execute(avatar.key);
    }
}

export const DeleteUnusedAvatarUseCaseImplementation = Abstraction.createImplementation({
    implementation: DeleteUnusedAvatarUseCaseImpl,
    dependencies: [IdentityContext, FindUserRecordsUseCase, DeletePermanentUserUploadUseCase]
});
