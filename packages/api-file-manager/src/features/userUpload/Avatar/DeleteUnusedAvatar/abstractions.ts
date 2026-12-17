import { createAbstraction } from "@webiny/feature/api";
import type { Result } from "@webiny/feature/api";
import type { FindUserRecordsUseCase } from "@webiny/api-core/features/users/FindUserRecords/index.js";
import type { AdminUser } from "@webiny/api-core/types/users.js";
import type { UploadedAvatar } from "~/domain/userUpload/UploadedAvatar.js";
import type { DeletePermanentUserUploadUseCase } from "~/features/userUpload/DeletePermanentUserUpload/index.js";

export interface IDeleteUnusedAvatarParams {
    // The record that stopped showing the avatar, because it was replaced or deleted.
    user: AdminUser;
    avatar: UploadedAvatar;
}

export interface IDeleteUnusedAvatarUseCase {
    execute(params: IDeleteUnusedAvatarParams): DeleteUnusedAvatarUseCase.Return;
}

type UseCaseError = FindUserRecordsUseCase.Error | DeletePermanentUserUploadUseCase.Error;

export const DeleteUnusedAvatarUseCase = createAbstraction<IDeleteUnusedAvatarUseCase>(
    "FileManager/DeleteUnusedAvatarUseCase"
);

export namespace DeleteUnusedAvatarUseCase {
    export type Interface = IDeleteUnusedAvatarUseCase;
    export type Params = IDeleteUnusedAvatarParams;
    export type Error = UseCaseError;
    export type Return = Promise<Result<void, UseCaseError>>;
}
