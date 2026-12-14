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

export interface IPromptContextViewModel {
    /** Empty until the settings load, and when none are set up. A kind with none shows no picker. */
    projects: PromptContextOption[];
    readerPersonas: PromptContextOption[];
    writerPersonas: PromptContextOption[];
    project: PromptContextOption | null;
    readerPersona: PromptContextOption | null;
    writerPersona: PromptContextOption | null;
    files: PromptContextFile[];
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
    /** Attach files. One already attached is not added twice. */
    attachFiles(files: PromptContextFile[]): void;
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
}
