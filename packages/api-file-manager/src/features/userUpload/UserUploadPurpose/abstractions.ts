import { createAbstraction } from "@webiny/feature/api";

export interface IUserUploadPurpose {
    /** The name a client asks for, e.g. `avatar`. It is also the folder of a permanent file. */
    readonly name: string;
    /**
     * A temporary file goes under `tmp/`: it is never delivered by URL, and it is deleted after
     * a while. A permanent file goes under `uploads/` and is delivered like any other file.
     *
     * A file that is kept only once something saves it, such as an avatar, is temporary too. The
     * code that saves it calls `MakeUserUploadPermanentUseCase`, so a file nobody saves is deleted.
     */
    readonly temporary: boolean;
    /** The largest file accepted, in bytes. File Manager's own upload limit still applies. */
    readonly maxFileSize: number;
    /** Whether a file of this MIME type may be uploaded. */
    accepts(type: string): boolean;
}

/**
 * Something users upload a file for without File Manager, such as an avatar or a file attached to
 * an AI chat. Any signed-in identity may upload for a registered purpose, into its own folder. The
 * file gets no File Manager record, so it never shows in File Manager.
 *
 * Register one implementation per purpose. A client asking for a name nobody registered is refused.
 *
 * The registered `FileUploadModifier`s do not run on these uploads. A modifier may change a file's
 * key, and a user upload's key has to stay inside its owner's folder.
 */
export const UserUploadPurpose = createAbstraction<IUserUploadPurpose>(
    "FileManager/UserUploadPurpose"
);

export namespace UserUploadPurpose {
    export type Interface = IUserUploadPurpose;
}
