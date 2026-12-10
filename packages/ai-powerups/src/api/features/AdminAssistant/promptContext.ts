import type { AiPromptContextBuilder } from "~/api/features/AiPromptContext/index.js";
import type { ProjectFileContent } from "~/api/features/AiPromptContext/index.js";
import type { UploadedFileRef } from "~/api/features/AiPromptContext/abstractions.js";
import { isRecord } from "./clientTools/isRecord.js";

/**
 * The composer control the page editor adds: which project, reader persona and writer persona the
 * assistant writes for, and files attached for it to read.
 */
export const PROMPT_CONTEXT_CONTROL = "promptContext";

/** Attached files are listed in every request's instructions, so keep the list short. */
const MAX_ATTACHED_FILES = 10;

const MAX_ID_LENGTH = 100;

// A user upload's key: `tmp/<day>/<owner>/<id>/<name>`, with a name of up to a few hundred characters.
const MAX_KEY_LENGTH = 1024;

const MAX_NAME_LENGTH = 255;

const textOf = (value: unknown, maxLength: number): string | undefined => {
    if (typeof value !== "string" || !value || value.length > maxLength) {
        return undefined;
    }
    return value;
};

const uploadedFileOf = (value: unknown): UploadedFileRef | undefined => {
    if (!isRecord(value)) {
        return undefined;
    }
    const key = textOf(value["key"], MAX_KEY_LENGTH);
    const name = textOf(value["name"], MAX_NAME_LENGTH);
    const type = textOf(value["type"], MAX_NAME_LENGTH);
    if (!key || !name || !type) {
        return undefined;
    }
    return { key, name, type };
};

const idOf = (value: unknown): string | undefined => textOf(value, MAX_ID_LENGTH);

/**
 * Reads the control's value from the request's `controls`. Anything malformed is dropped rather
 * than refused: the question is still worth answering, only without the chosen voice.
 */
export const parsePromptContext = (
    controls: Record<string, unknown> | undefined
): AiPromptContextBuilder.Params | undefined => {
    const value = controls?.[PROMPT_CONTEXT_CONTROL];
    if (!isRecord(value)) {
        return undefined;
    }

    const files = Array.isArray(value["additionalFileIds"]) ? value["additionalFileIds"] : [];
    const additionalFileIds = files
        .map(idOf)
        .filter((id): id is string => !!id)
        .slice(0, MAX_ATTACHED_FILES);

    /*
     * Files uploaded into the chat, by the key their upload returned. Only the key is trusted, and
     * only as far as the user's own folder: reading one checks it is theirs.
     */
    const uploads = Array.isArray(value["uploadedFiles"]) ? value["uploadedFiles"] : [];
    const uploadedFiles = uploads
        .map(uploadedFileOf)
        .filter((file): file is UploadedFileRef => !!file)
        .slice(0, MAX_ATTACHED_FILES - additionalFileIds.length);

    const params: AiPromptContextBuilder.Params = {
        projectId: idOf(value["projectId"]) ?? null,
        readerPersonaId: idOf(value["readerPersonaId"]) ?? null,
        writerPersonaId: idOf(value["writerPersonaId"]) ?? null,
        additionalFileIds,
        uploadedFiles
    };

    const empty =
        !params.projectId &&
        !params.readerPersonaId &&
        !params.writerPersonaId &&
        additionalFileIds.length === 0 &&
        uploadedFiles.length === 0;
    return empty ? undefined : params;
};

/**
 * The files the user attached, listed for the model like a project's reference files: by id, read
 * with `read_project_file` when relevant. Their contents are not inlined, since the list is sent
 * again with every question in the chat.
 */
export const describeAttachedFiles = (files: ProjectFileContent[]): string => {
    if (files.length === 0) {
        return "";
    }

    const lines = files.map(file => `- id: "${file.id}", name: "${file.name}"`);
    return [
        "## Files the user attached",
        "",
        "The user attached these files for you to work from. Read one with the `read_project_file` tool when it is relevant to the request.",
        "",
        ...lines
    ].join("\n");
};
