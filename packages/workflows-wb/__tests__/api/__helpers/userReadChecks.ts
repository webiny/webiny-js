import { ReviewTargetReadAccess } from "@webiny/workflows/api/features/review/ReviewTargetReadAccess/index.js";

export interface UserTargetReadCheck {
    userId: string;
    model: string;
    targetId: string;
    targetRevisionId: string;
}

export interface UserFolderReadCheck {
    userId: string;
    model: string;
    folderId: string | null;
}

export const canUserRead = async (
    access: ReviewTargetReadAccess.Interface,
    params: UserTargetReadCheck
): Promise<boolean> => {
    const readable = await access.filterReadableUsers({
        model: params.model,
        read: {
            type: "target",
            targetId: params.targetId,
            targetRevisionId: params.targetRevisionId
        },
        users: [{ id: params.userId, displayName: params.userId }]
    });
    return readable.includes(params.userId);
};

export const canUserReadInFolder = async (
    access: ReviewTargetReadAccess.Interface,
    params: UserFolderReadCheck
): Promise<boolean> => {
    const readable = await access.filterReadableUsers({
        model: params.model,
        read: { type: "folder", folderId: params.folderId },
        users: [{ id: params.userId, displayName: params.userId }]
    });
    return readable.includes(params.userId);
};
