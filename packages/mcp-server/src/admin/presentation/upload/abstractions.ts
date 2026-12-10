import { createAbstraction } from "@webiny/feature/admin";

export type UploadPageStatus =
    | "loading"
    | "switchingTenant"
    | "ready"
    | "uploading"
    | "uploaded"
    | "error";

export interface IUploadPageViewModel {
    status: UploadPageStatus;
    // Who asks and for what, once the request is loaded.
    description: string | null;
    // The agent's own message to the person.
    note: string | null;
    clientName: string | null;
    // Why the page can't go on, or why the last upload failed.
    error: string | null;
    // The file being sent, or the one that was.
    fileName: string | null;
    progress: number;
    // What the page says once the file is uploaded.
    doneMessage: string | null;
}

/**
 * Admin's page for an agent's `requestFileUpload` link: shows who asks, takes the person's file,
 * uploads it to File Manager and answers the request with it. Opens the request's tenant first.
 */
export interface IUploadPagePresenter {
    readonly vm: IUploadPageViewModel;
    init(requestId: string | undefined): Promise<void>;
    upload(file: File): Promise<void>;
    dispose(): void;
}

export const UploadPagePresenter =
    createAbstraction<IUploadPagePresenter>("Mcp/UploadPagePresenter");

export namespace UploadPagePresenter {
    export type Interface = IUploadPagePresenter;
    export type ViewModel = IUploadPageViewModel;
    export type Status = UploadPageStatus;
}
