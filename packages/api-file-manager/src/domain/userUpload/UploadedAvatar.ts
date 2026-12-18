import { UserUploadFolder } from "./UserUploadFolder.js";
import { UserUploadOwner } from "./UserUploadOwner.js";

interface AvatarValue {
    id?: string;
}

interface AvatarHolder {
    tenant: string;
    avatar?: AvatarValue | null;
}

/**
 * A user's avatar that was uploaded from the computer, rather than picked from File Manager. Its
 * id is its storage key, `uploads/<owner>/avatar/<id>/<name>`.
 */
export class UploadedAvatar {
    // The purpose `AvatarUploadPurpose` registers.
    static readonly PURPOSE = "avatar";

    private constructor(readonly key: string) {}

    /** The uploaded avatar in a user's `avatar` field, or `null` for a File Manager file or none. */
    static from(avatar: AvatarValue | null | undefined): UploadedAvatar | null {
        const key = avatar?.id;
        if (!key || !UserUploadFolder.isPermanentKeyFor(key, UploadedAvatar.PURPOSE)) {
            return null;
        }
        return new UploadedAvatar(key);
    }

    // The key of an avatar uploaded since the user was last saved: a temporary upload, not kept yet.
    static pendingKey(avatar: AvatarValue | null | undefined): string | null {
        const key = avatar?.id;
        if (typeof key !== "string" || !UserUploadFolder.isTemporaryKey(key)) {
            return null;
        }
        return key;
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

    // Linking a user to another tenant copies the avatar into the new record.
    isUsedOutside(tenant: string, records: AvatarHolder[]): boolean {
        return records.some(record => {
            return record.tenant !== tenant && record.avatar?.id === this.key;
        });
    }
}
