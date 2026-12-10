import { makeAutoObservable } from "mobx";
import { runInAction } from "mobx";
import { UploadUserFileUseCase } from "@webiny/app-admin/features/userUpload/abstractions.js";
import { GetSettingsUseCase } from "~/admin/features/settings/getSettings/index.js";
import type { IAiPowerUpsSettings } from "~/admin/features/settings/shared/abstractions.js";
import type { IAiPowerUpsPersonaPreset } from "~/admin/features/settings/shared/abstractions.js";
import { CHAT_ATTACHMENT_PURPOSE } from "~/shared/chatAttachment.js";
import { PromptContextPresenter as Abstraction } from "./abstractions.js";

interface Upload {
    // Local to the composer, until the upload has a key.
    id: string;
    name: string;
    type: string;
    status: "uploading" | "attached" | "failed";
    progress: number;
    error?: string;
    key?: string;
}

const toOption = (preset: { id: string; name: string; description?: string }) => {
    const option: Abstraction.Option = { id: preset.id, name: preset.name };
    if (preset.description) {
        option.description = preset.description;
    }
    return option;
};

const personaOptions = (presets: IAiPowerUpsPersonaPreset[] | undefined) => {
    return (presets ?? []).map(toOption);
};

/*
 * A singleton, so the choice outlives one editor: going from one page to the next keeps the voice
 * the user picked. It is not saved, so a reload starts with none.
 */
class PromptContextPresenterImpl implements Abstraction.Interface {
    private settings: IAiPowerUpsSettings | null = null;
    private projectId: string | null = null;
    private readerPersonaId: string | null = null;
    private writerPersonaId: string | null = null;
    private files: Abstraction.File[] = [];
    private uploads: Upload[] = [];
    private nextUploadId = 1;
    // Machinery, not state anything renders: one per running upload, by upload id.
    private controllers = new Map<string, AbortController>();

    constructor(
        private getSettings: GetSettingsUseCase.Interface,
        private uploadUserFile: UploadUserFileUseCase.Interface
    ) {
        makeAutoObservable<
            PromptContextPresenterImpl,
            "getSettings" | "uploadUserFile" | "controllers"
        >(
            this,
            { getSettings: false, uploadUserFile: false, controllers: false },
            { autoBind: true }
        );
    }

    get vm(): Abstraction.ViewModel {
        const projects = (this.settings?.projects?.presets ?? []).map(toOption);
        const readerPersonas = personaOptions(this.settings?.readerPersonas?.presets);
        const writerPersonas = personaOptions(this.settings?.writerPersonas?.presets);

        return {
            projects,
            readerPersonas,
            writerPersonas,
            project: projects.find(option => option.id === this.projectId) ?? null,
            readerPersona:
                readerPersonas.find(option => option.id === this.readerPersonaId) ?? null,
            writerPersona:
                writerPersonas.find(option => option.id === this.writerPersonaId) ?? null,
            files: [
                ...this.files.map(file => ({ ...file, status: "attached" as const })),
                ...this.uploads.map(upload => {
                    const attachment: Abstraction.Attachment = {
                        id: upload.id,
                        name: upload.name,
                        status: upload.status
                    };
                    if (upload.status === "uploading") {
                        attachment.progress = upload.progress;
                    }
                    if (upload.error) {
                        attachment.error = upload.error;
                    }
                    return attachment;
                })
            ],
            uploading: this.uploads.some(upload => upload.status === "uploading")
        };
    }

    async load(): Promise<void> {
        const result = await this.getSettings.execute();
        if (result.isFail()) {
            // No settings means no projects or personas to offer; the chips stay empty.
            return;
        }
        const settings = result.value;
        runInAction(() => {
            this.settings = settings;
        });
    }

    setProject(id: string | null): void {
        this.projectId = id;
        const project = this.settings?.projects?.presets?.find(preset => preset.id === id);
        if (project?.defaultReaderPersonaId) {
            this.readerPersonaId = project.defaultReaderPersonaId;
        }
        if (project?.defaultWriterPersonaId) {
            this.writerPersonaId = project.defaultWriterPersonaId;
        }
    }

    setReaderPersona(id: string | null): void {
        this.readerPersonaId = id;
    }

    setWriterPersona(id: string | null): void {
        this.writerPersonaId = id;
    }

    attachFiles(files: Abstraction.File[]): void {
        const attached = new Set(this.files.map(file => file.id));
        const added = files.filter(file => !attached.has(file.id));
        this.files = [...this.files, ...added];
    }

    async uploadFiles(files: File[]): Promise<void> {
        const uploads = files.map(file => this.upload(file));
        await Promise.all(uploads);
    }

    removeFile(id: string): void {
        this.files = this.files.filter(file => file.id !== id);
        this.controllers.get(id)?.abort();
        this.controllers.delete(id);
        this.uploads = this.uploads.filter(upload => upload.id !== id);
    }

    private async upload(file: File): Promise<void> {
        const upload: Upload = {
            id: `upload-${this.nextUploadId++}`,
            name: file.name,
            type: file.type,
            status: "uploading",
            progress: 0
        };
        const controller = new AbortController();
        this.controllers.set(upload.id, controller);
        this.uploads = [...this.uploads, upload];

        const result = await this.uploadUserFile.execute({
            purpose: CHAT_ATTACHMENT_PURPOSE,
            file,
            signal: controller.signal,
            onProgress: progress => {
                this.updateUpload(upload.id, { progress: progress.percentage });
            }
        });

        // Removed while it uploaded: nothing is left to update.
        if (controller.signal.aborted) {
            return;
        }
        this.controllers.delete(upload.id);
        if (result.isFail()) {
            this.updateUpload(upload.id, { status: "failed", error: result.error.message });
            return;
        }
        const uploaded = result.value;
        this.updateUpload(upload.id, {
            status: "attached",
            key: uploaded.key,
            // The server's type, which it read from the name when the browser had none.
            type: uploaded.type
        });
    }

    private updateUpload(id: string, changes: Partial<Upload>): void {
        this.uploads = this.uploads.map(upload => {
            return upload.id === id ? { ...upload, ...changes } : upload;
        });
    }

    /*
     * Only choices that are still presets: one deleted in the settings since it was picked is not
     * sent, so the request never names a project the server can't find.
     */
    value(): Record<string, unknown> | undefined {
        const { project, readerPersona, writerPersona } = this.vm;
        const value: Record<string, unknown> = {};
        if (project) {
            value["projectId"] = project.id;
        }
        if (readerPersona) {
            value["readerPersonaId"] = readerPersona.id;
        }
        if (writerPersona) {
            value["writerPersonaId"] = writerPersona.id;
        }
        if (this.files.length > 0) {
            value["additionalFileIds"] = this.files.map(file => file.id);
        }
        const uploaded = this.uploads.filter(upload => upload.status === "attached");
        if (uploaded.length > 0) {
            value["uploadedFiles"] = uploaded.map(upload => {
                return { key: upload.key, name: upload.name, type: upload.type };
            });
        }
        return Object.keys(value).length > 0 ? value : undefined;
    }
}

export const PromptContextPresenterImplementation = Abstraction.createImplementation({
    implementation: PromptContextPresenterImpl,
    dependencies: [GetSettingsUseCase, UploadUserFileUseCase]
});
