import { createAbstraction } from "@webiny/feature/api";

export type KeptAvatarValue = { id?: string; src?: string } | null | undefined;

export interface IUploadedAvatarKeeper {
    // `userId` is the user whose avatar it is.
    keep<TAvatar extends KeptAvatarValue>(avatar: TAvatar, userId: string): Promise<TAvatar>;
}

/*
 * A user is never saved with an avatar that points at nothing, so a failure to keep the file is
 * thrown and stops the save.
 */
export const UploadedAvatarKeeper = createAbstraction<IUploadedAvatarKeeper>(
    "FileManager/UploadedAvatarKeeper"
);

export namespace UploadedAvatarKeeper {
    export type Interface = IUploadedAvatarKeeper;
}
