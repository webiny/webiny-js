import { createAbstraction } from "@webiny/feature/admin";

/** One choice in a prompt context picker. */
export interface PromptContextOption {
    id: string;
    name: string;
    /** A line under the name: a project's description, a persona's. */
    description?: string;
}

/** A file attached for the assistant to read. */
export interface PromptContextFile {
    id: string;
    name: string;
}

/**
 * A file in the composer: one attached from File Manager, or one uploaded from the user's computer.
 * An upload is sent with the question only once it has finished.
 */
export interface PromptContextAttachment extends PromptContextFile {
    status: "attached" | "uploading" | "failed";
    /** 0 to 100, while it uploads. */
    progress?: number;
    /** Why the upload failed. */
    error?: string;
}

export interface IPromptContextViewModel {
    /** Empty until the settings load, and when none are set up. A kind with none shows no picker. */
    projects: PromptContextOption[];
    readerPersonas: PromptContextOption[];
    writerPersonas: PromptContextOption[];
    project: PromptContextOption | null;
    readerPersona: PromptContextOption | null;
    writerPersona: PromptContextOption | null;
    files: PromptContextAttachment[];
    /** Whether any upload is still running. A question sent now goes without that file. */
    uploading: boolean;
}

/**
 * Which project, reader persona and writer persona the assistant writes for in an editor (the page
 * editor, the content entry editor), and the files attached for it, chosen once for the chat.
 */
export interface IPromptContextPresenter {
    readonly vm: IPromptContextViewModel;
    /** Read the presets from the AI Power-Ups settings. */
    load(): Promise<void>;
    /** Choosing a project also chooses its default personas. */
    setProject(id: string | null): void;
    setReaderPersona(id: string | null): void;
    setWriterPersona(id: string | null): void;
    /** Attach files from File Manager. One already attached is not added twice. */
    attachFiles(files: PromptContextFile[]): void;
    /**
     * Upload files from the user's computer for the assistant to read. They are temporary: the API
     * deletes them after 7 days (`TEMPORARY_UPLOAD_DAYS` in api-file-manager), and they never show in File Manager.
     */
    uploadFiles(files: File[]): Promise<void>;
    /** Removes an attached or uploaded file. An upload still running is stopped. */
    removeFile(id: string): void;
    /** What the request carries, as the server's `promptContext` control reads it. */
    value(): Record<string, unknown> | undefined;
}

export const PromptContextPresenter = createAbstraction<IPromptContextPresenter>(
    "AssistantPromptContext/PromptContextPresenter"
);

export namespace PromptContextPresenter {
    export type Interface = IPromptContextPresenter;
    export type ViewModel = IPromptContextViewModel;
    export type Option = PromptContextOption;
    export type File = PromptContextFile;
    export type Attachment = PromptContextAttachment;
}
