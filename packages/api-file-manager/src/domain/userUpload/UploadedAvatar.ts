import { UserUploadFolder } from "./UserUploadFolder.js";
import { UserUploadOwner } from "./UserUploadOwner.js";

// The purpose `AvatarUploadPurpose` registers.
export const AVATAR_UPLOAD_PURPOSE = "avatar";

interface AvatarValue {
    id?: string;
}

/**
 * A user's avatar that was uploaded from the computer, rather than picked from File Manager. Its
 * id is its storage key, `uploads/<owner>/avatar/<id>/<name>`.
 */
export class UploadedAvatar {
    private constructor(readonly key: string) {}

    /** The uploaded avatar in a user's `avatar` field, or `null` for a File Manager file or none. */
    static from(avatar: AvatarValue | null | undefined): UploadedAvatar | null {
        const key = avatar?.id;
        if (!key || !UserUploadFolder.isPermanentKeyFor(key, AVATAR_UPLOAD_PURPOSE)) {
            return null;
        }
        return new UploadedAvatar(key);
    }

    /**
     * Whether one of these identities uploaded the file. The `avatar` field takes any value, so a
     * user can point it at someone else's key; only the uploader's own files may be deleted.
     */
    isUploadedByAnyOf(identityIds: string[]): boolean {
        return identityIds.some(identityId => {
            const owner = UserUploadOwner.fromIdentityId(identityId);
            return UserUploadFolder.isOwnedBy(this.key, owner);
        });
    }
}
