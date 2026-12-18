import { IdentityContext } from "@webiny/api-core/features/security/IdentityContext/index.js";
import { UploadedAvatar } from "~/domain/userUpload/UploadedAvatar.js";
import { UserUploadNotFoundError } from "~/domain/userUpload/errors.js";
import { MakeUserUploadPermanentUseCase } from "~/features/userUpload/MakeUserUploadPermanent/index.js";
import { CopyUserUploadFromTenantUseCase } from "~/features/userUpload/CopyUserUploadFromTenant/index.js";
import { UploadedAvatarKeeper as Abstraction } from "./abstractions.js";
import type { KeptAvatarValue } from "./abstractions.js";

class UploadedAvatarKeeperImpl implements Abstraction.Interface {
    constructor(
        private identityContext: IdentityContext.Interface,
        private makePermanent: MakeUserUploadPermanentUseCase.Interface,
        private copyFromTenant: CopyUserUploadFromTenantUseCase.Interface
    ) {}

    async keep<TAvatar extends KeptAvatarValue>(avatar: TAvatar, userId: string): Promise<TAvatar> {
        const key = UploadedAvatar.pendingKey(avatar);
        if (!key) {
            return this.copyToTenant(avatar, userId);
        }

        const result = await this.makePermanent.execute({ key, purpose: UploadedAvatar.PURPOSE });
        if (result.isFail()) {
            throw result.error;
        }

        // `src` was only a preview in the browser.
        const { key: permanentKey, url } = result.value;
        const kept = { ...avatar, id: permanentKey, src: url };
        return kept as TAvatar;
    }

    /*
     * Linking a user to another tenant brings their avatar along. Files are stored per tenant, so
     * the tenant gets its own copy, and deleting it later never touches the other tenant's file.
     */
    private async copyToTenant<TAvatar extends KeptAvatarValue>(
        avatar: TAvatar,
        userId: string
    ): Promise<TAvatar> {
        const uploaded = UploadedAvatar.from(avatar);
        // Only the user's own avatar, or one the person saving uploaded, the same rule as deleting.
        const identity = this.identityContext.getIdentity();
        if (!uploaded || !uploaded.isUploadedByAnyOf([userId, identity.id])) {
            return avatar;
        }

        const result = await this.copyFromTenant.execute({
            key: uploaded.key,
            purpose: UploadedAvatar.PURPOSE
        });
        if (result.isFail()) {
            // A key no tenant stores is left as it is, like any other value of the field.
            if (result.error instanceof UserUploadNotFoundError) {
                return avatar;
            }
            throw result.error;
        }

        const { key: copyKey, url } = result.value;
        if (copyKey === uploaded.key) {
            return avatar;
        }
        const copied = { ...avatar, id: copyKey, src: url };
        return copied as TAvatar;
    }
}

export const UploadedAvatarKeeperImplementation = Abstraction.createImplementation({
    implementation: UploadedAvatarKeeperImpl,
    dependencies: [IdentityContext, MakeUserUploadPermanentUseCase, CopyUserUploadFromTenantUseCase]
});
