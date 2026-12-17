import { GetSettingsUseCase } from "~/api/features/GetSettings/index.js";
import { GetFileContentsByIdUseCase } from "@webiny/api-file-manager/features/file/GetFileContentsById/index.js";
import { GetFileUseCase } from "@webiny/api-file-manager/features/file/GetFile/index.js";
import { TextExtractor } from "@webiny/api-core/features/ai/index.js";
import { GetUserUploadContentsUseCase } from "@webiny/api-file-manager/features/userUpload/GetUserUploadContents/index.js";
import { TEMPORARY_UPLOAD_DAYS } from "@webiny/api-file-manager/features/userUpload/UserUploadPurpose/index.js";
import {
    AiPromptContextBuilder as Abstraction,
    ProjectFileAssembler,
    type AiPromptContext,
    type AiPromptContextParams,
    type ProjectFileContent,
    type ResolvedPersona,
    type ResolvedProject
} from "./abstractions.js";
import type { UploadedFileRef } from "./abstractions.js";
import type { IAiPowerUpsSettings } from "~/api/types.js";
import type { ProjectPreset } from "~/api/features/Projects/types.js";
import { WriterPersonaSection } from "./WriterPersonaSection.js";
import { ReaderPersonaSection } from "./ReaderPersonaSection.js";
import { ProjectSection } from "./ProjectSection.js";

function resolvePersonas(
    settings: IAiPowerUpsSettings,
    project: ProjectPreset | undefined,
    params: AiPromptContextParams
): { reader?: ResolvedPersona; writer?: ResolvedPersona } {
    const readerPersonaId = params.readerPersonaId ?? project?.defaultReaderPersonaId ?? undefined;
    const writerPersonaId = params.writerPersonaId ?? project?.defaultWriterPersonaId ?? undefined;

    const readerPreset = readerPersonaId
        ? settings.readerPersonas?.presets?.find(p => p.id === readerPersonaId)
        : undefined;

    const writerPreset = writerPersonaId
        ? settings.writerPersonas?.presets?.find(p => p.id === writerPersonaId)
        : undefined;

    return {
        reader: readerPreset
            ? {
                  name: readerPreset.name,
                  description: readerPreset.description,
                  style: readerPreset.style
              }
            : undefined,
        writer: writerPreset
            ? {
                  name: writerPreset.name,
                  description: writerPreset.description,
                  style: writerPreset.style
              }
            : undefined
    };
}

function formatContext(ctx: AiPromptContext): string {
    const sections: string[] = [];

    if (ctx.writerPersona) {
        sections.push(WriterPersonaSection.format(ctx.writerPersona));
    }
    if (ctx.readerPersona) {
        sections.push(ReaderPersonaSection.format(ctx.readerPersona));
    }
    if (ctx.project) {
        const projectText = ProjectSection.format(ctx.project);
        if (projectText) {
            sections.push(projectText);
        }
    }
    return sections.length > 0 ? "\n\n" + sections.join("\n\n") : "";
}

function emptyContext(warnings: string[]): AiPromptContext {
    return {
        project: undefined,
        readerPersona: undefined,
        writerPersona: undefined,
        allProjectFiles: [],
        additionalFiles: [],
        excludedFileIds: new Set(),
        cacheHit: false,
        warnings,
        toString() {
            return "";
        }
    };
}

interface FileBytes {
    id: string;
    name: string;
    /** "additional" or "uploaded", for the warnings. */
    source: string;
    bytes: Buffer;
    type: string;
    description?: string;
}

// What `read_project_file` returns for an uploaded file that was deleted.
const UPLOADED_FILE_GONE =
    `This file is no longer available: files uploaded into the chat are deleted after ${TEMPORARY_UPLOAD_DAYS} days. ` +
    "Tell the user, and ask them to upload it again if they still need it.";

class AiPromptContextBuilderImpl implements Abstraction.Interface {
    constructor(
        private getSettings: GetSettingsUseCase.Interface,
        private fileAssembler: ProjectFileAssembler.Interface,
        private getFileContents: GetFileContentsByIdUseCase.Interface,
        private getFile: GetFileUseCase.Interface,
        private textExtractor: TextExtractor.Interface,
        private getUserUploadContents: GetUserUploadContentsUseCase.Interface
    ) {}

    async execute(params: AiPromptContextParams): Promise<AiPromptContext> {
        const warnings: string[] = [];

        const settingsResult = await this.getSettings.execute();
        if (settingsResult.isFail()) {
            warnings.push("Failed to load AI PowerUps settings.");
            return emptyContext(warnings);
        }

        const settings = settingsResult.value;
        const projectPreset = params.projectId
            ? settings.projects?.presets?.find(p => p.id === params.projectId)
            : undefined;

        const { reader, writer } = resolvePersonas(settings, projectPreset, params);
        const excludedFileIds = new Set(params.excludedFileIds ?? []);

        let project: ResolvedProject | undefined;
        let allProjectFiles: ProjectFileContent[] = [];
        let cacheHit = false;

        if (projectPreset) {
            const assembled = await this.fileAssembler.execute(
                projectPreset.id,
                projectPreset.version ?? 0,
                projectPreset.files ?? [],
                warnings
            );
            allProjectFiles = assembled.files;
            cacheHit = assembled.cacheHit;

            const visibleFiles =
                excludedFileIds.size > 0
                    ? allProjectFiles.filter(f => !excludedFileIds.has(f.id))
                    : allProjectFiles;

            project = {
                name: projectPreset.name,
                instructions: projectPreset.instructions,
                files: visibleFiles,
                totalTokens: visibleFiles.reduce((sum, f) => sum + f.tokenCount, 0)
            };
        }

        const additionalFiles = [
            ...(await this.fetchAdditionalFiles(params.additionalFileIds, warnings)),
            ...(await this.fetchUploadedFiles(params.uploadedFiles, warnings))
        ];
        if (additionalFiles.length > 0) {
            allProjectFiles = [...allProjectFiles, ...additionalFiles];
        }

        const ctx: AiPromptContext = {
            project,
            readerPersona: reader,
            writerPersona: writer,
            allProjectFiles,
            additionalFiles,
            excludedFileIds,
            cacheHit,
            warnings,
            toString() {
                return formatContext(this);
            }
        };

        return ctx;
    }

    private async fetchAdditionalFiles(
        fileIds: string[] | null | undefined,
        warnings: string[]
    ): Promise<ProjectFileContent[]> {
        if (!fileIds || fileIds.length === 0) {
            return [];
        }

        const fetches = fileIds.map(async (fileId): Promise<ProjectFileContent | null> => {
            const [contentsResult, damResult] = await Promise.all([
                this.getFileContents.execute(fileId),
                this.getFile.execute(fileId)
            ]);

            if (contentsResult.isFail()) {
                warnings.push(
                    `Failed to load additional file (${fileId}): ${contentsResult.error.message}`
                );
                return null;
            }

            const name = damResult.isOk() ? damResult.value.name : fileId;
            const type = damResult.isOk() ? damResult.value.type : "application/octet-stream";
            const file: FileBytes = {
                id: fileId,
                name,
                source: "additional",
                bytes: contentsResult.value.buffer,
                type
            };
            if (damResult.isOk() && damResult.value.description) {
                file.description = damResult.value.description;
            }
            return this.toFileContent(file, warnings);
        });
        const results = await Promise.all(fetches);

        return results.filter((r): r is ProjectFileContent => r !== null);
    }

    /*
     * Uploaded files are read by key, as the signed-in user: the use case refuses a key outside
     * their own folder. A temporary upload is deleted after `TEMPORARY_UPLOAD_DAYS` days, so a file that is gone stays in
     * the list with a note, and the model can tell the user to upload it again.
     */
    private async fetchUploadedFiles(
        files: UploadedFileRef[] | null | undefined,
        warnings: string[]
    ): Promise<ProjectFileContent[]> {
        if (!files || files.length === 0) {
            return [];
        }

        const fetches = files.map(async (file): Promise<ProjectFileContent | null> => {
            // The type is known before the read, so a file no extractor reads is never loaded.
            if (!this.textExtractor.canExtract(file.type)) {
                warnings.push(
                    `Skipped uploaded file "${file.name}" (${file.key}): unsupported type "${file.type}".`
                );
                return null;
            }

            const result = await this.getUserUploadContents.execute({ key: file.key });
            if (result.isFail()) {
                if (result.error.code !== "FileManager/UserUpload/NotFound") {
                    warnings.push(
                        `Failed to load uploaded file "${file.name}": ${result.error.message}`
                    );
                    return null;
                }
                const content = UPLOADED_FILE_GONE;
                return { id: file.key, name: file.name, content, tokenCount: 0 };
            }

            const bytes: FileBytes = {
                id: file.key,
                name: file.name,
                source: "uploaded",
                bytes: result.value.contents,
                type: file.type
            };
            return this.toFileContent(bytes, warnings);
        });
        const results = await Promise.all(fetches);

        return results.filter((r): r is ProjectFileContent => r !== null);
    }

    /*
     * One file's bytes as text the model can read. A type with no extractor, or bytes the extractor
     * fails on, adds a warning and skips that file: one bad attachment must not fail the question.
     */
    private async toFileContent(
        file: FileBytes,
        warnings: string[]
    ): Promise<ProjectFileContent | null> {
        if (!this.textExtractor.canExtract(file.type)) {
            warnings.push(
                `Skipped ${file.source} file "${file.name}" (${file.id}): unsupported type "${file.type}".`
            );
            return null;
        }

        try {
            const extracted = await this.textExtractor.extract(file.bytes, file.type);
            const content = extracted.text;
            const fileContent: ProjectFileContent = {
                id: file.id,
                name: file.name,
                content,
                tokenCount: Math.ceil(content.length / 4)
            };
            if (file.description) {
                fileContent.description = file.description;
            }
            return fileContent;
        } catch (error) {
            const message = error instanceof Error ? error.message : String(error);
            warnings.push(`Could not read ${file.source} file "${file.name}": ${message}`);
            return null;
        }
    }
}

export const AiPromptContextBuilder = Abstraction.createImplementation({
    implementation: AiPromptContextBuilderImpl,
    dependencies: [
        GetSettingsUseCase,
        ProjectFileAssembler,
        GetFileContentsByIdUseCase,
        GetFileUseCase,
        TextExtractor,
        GetUserUploadContentsUseCase
    ]
});
