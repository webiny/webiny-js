import { createAbstraction } from "@webiny/feature/admin";

/** What a user's `avatar` field holds: the same shape for an upload and a File Manager file. */
export interface AvatarValue {
    /** For an uploaded avatar, its storage key. For a File Manager file, the file's id. */
    id: string;
    src: string;
}

export interface AvatarUploadVM {
    uploading: boolean;
    /** Why the last upload failed. Cleared when the next one starts. */
    error: string | null;
}

export interface IAvatarUploadPresenter {
    vm: AvatarUploadVM;

    /**
     * Uploads an avatar from the user's computer, as a temporary file. It never shows in File
     * Manager. Returns the value to save on the user, or `null` when the upload failed, with the
     * reason in `vm.error`. Its `src` is a preview of the picked file: saving the user makes the
     * file permanent and sets `src` to its URL. An avatar that is never saved is deleted after a
     * day.
     */
    upload(file: File): Promise<AvatarValue | null>;

    /**
     * Clears the upload state. The presenter is shared by the account form and the user form, so
     * the field calls this when it unmounts, and one form's error never shows on the next.
     */
    dispose(): void;
}

export const AvatarUploadPresenter = createAbstraction<IAvatarUploadPresenter>(
    "AdminUsers/AvatarUploadPresenter"
);

export namespace AvatarUploadPresenter {
    export type Interface = IAvatarUploadPresenter;
    export type VM = AvatarUploadVM;
    export type Value = AvatarValue;
}
