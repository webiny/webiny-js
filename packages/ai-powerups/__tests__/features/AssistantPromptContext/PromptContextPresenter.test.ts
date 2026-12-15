import { describe } from "vitest";
import { it } from "vitest";
import { expect } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/admin";
import { DomainError } from "@webiny/feature/admin";
import { UploadUserFileUseCase } from "@webiny/app-admin/features/userUpload/abstractions.js";
import { GetSettingsUseCase } from "~/admin/features/settings/getSettings/index.js";
import type { IAiPowerUpsSettings } from "~/admin/features/settings/shared/abstractions.js";
import { PromptContextFeature } from "~/admin/presentation/AssistantPromptContext/feature.js";

const settings = {
    projects: {
        presets: [
            {
                id: "velo",
                name: "Velo Co.",
                description: "Brand guide",
                defaultReaderPersonaId: "riders",
                defaultWriterPersonaId: "friendly",
                version: 1
            },
            { id: "trade", name: "Velo Co. Trade", version: 1 }
        ]
    },
    readerPersonas: { presets: [{ id: "riders", name: "First-time riders", description: "" }] },
    writerPersonas: {
        presets: [
            { id: "friendly", name: "Friendly expert", description: "" },
            { id: "formal", name: "Formal", description: "" }
        ]
    }
} as unknown as IAiPowerUpsSettings;

interface UploadCall {
    params: UploadUserFileUseCase.Params;
    finish: (outcome: "ok" | "fail") => void;
}

const setup = async () => {
    const uploads: UploadCall[] = [];
    const container = new Container();
    container.registerInstance(GetSettingsUseCase, { execute: async () => Result.ok(settings) });
    /*
     * Each upload waits until the test finishes it, so the test can read the composer while the
     * upload runs.
     */
    container.registerInstance(UploadUserFileUseCase, {
        execute(params: UploadUserFileUseCase.Params) {
            return new Promise(resolve => {
                uploads.push({
                    params,
                    finish: outcome => {
                        if (outcome === "fail") {
                            resolve(Result.fail(new DomainError({ message: "Too large" })));
                            return;
                        }
                        const key = `tmp/2026-12-10/0123456789abcdef/1/${params.file.name}`;
                        const { name } = params.file;
                        resolve(Result.ok({ id: "1", key, name, type: "text/markdown", size: 5 }));
                    }
                });
            });
        }
    } as unknown as UploadUserFileUseCase.Interface);
    PromptContextFeature.register(container);
    const { promptContext } = PromptContextFeature.resolve(container);
    await promptContext.load();
    return Object.assign(promptContext, { uploadCalls: uploads });
};

const flush = () => new Promise(resolve => setTimeout(resolve, 0));

describe("PromptContextPresenter", () => {
    it("sends nothing until something is chosen", async () => {
        const promptContext = await setup();

        expect(promptContext.value()).toBeUndefined();
        expect(promptContext.vm.projects.map(option => option.name)).toEqual([
            "Velo Co.",
            "Velo Co. Trade"
        ]);
    });

    it("chooses a project's default personas with it", async () => {
        const promptContext = await setup();

        promptContext.setProject("velo");

        expect(promptContext.vm.readerPersona?.name).toBe("First-time riders");
        expect(promptContext.vm.writerPersona?.name).toBe("Friendly expert");
        expect(promptContext.value()).toEqual({
            projectId: "velo",
            readerPersonaId: "riders",
            writerPersonaId: "friendly"
        });
    });

    it("keeps the personas the user picked when a project has no defaults", async () => {
        const promptContext = await setup();
        promptContext.setWriterPersona("formal");

        promptContext.setProject("trade");

        expect(promptContext.value()).toEqual({ projectId: "trade", writerPersonaId: "formal" });
    });

    it("attaches a file once, and sends no choice that is no longer a preset", async () => {
        const promptContext = await setup();
        promptContext.setReaderPersona("deleted-since");
        promptContext.attachFiles([{ id: "f1", name: "schedule.md" }]);
        promptContext.attachFiles([
            { id: "f1", name: "schedule.md" },
            { id: "f2", name: "prices.md" }
        ]);
        promptContext.removeFile("f2");

        expect(promptContext.vm.files).toEqual([
            { id: "f1", name: "schedule.md", status: "attached" }
        ]);
        expect(promptContext.value()).toEqual({ additionalFileIds: ["f1"] });
    });

    it("uploads a file for the chat, and sends it only once it has uploaded", async () => {
        const promptContext = await setup();
        const file = new File(["# Notes"], "notes.md", { type: "" });

        const done = promptContext.uploadFiles([file]);
        const [upload] = promptContext.uploadCalls;
        upload.params.onProgress?.({ sent: 3, total: 7, percentage: 42 });

        expect(upload.params.purpose).toBe("ai-chat-attachment");
        expect(promptContext.vm.files).toEqual([
            { id: "upload-1", name: "notes.md", status: "uploading", progress: 42 }
        ]);
        expect(promptContext.vm.uploading).toBe(true);
        expect(promptContext.value()).toBeUndefined();

        upload.finish("ok");
        await done;

        expect(promptContext.vm.uploading).toBe(false);
        expect(promptContext.value()).toEqual({
            uploadedFiles: [
                {
                    key: "tmp/2026-12-10/0123456789abcdef/1/notes.md",
                    name: "notes.md",
                    type: "text/markdown"
                }
            ]
        });
    });

    it("shows why an upload failed, and sends nothing for it", async () => {
        const promptContext = await setup();

        const done = promptContext.uploadFiles([new File(["x"], "big.txt")]);
        promptContext.uploadCalls[0].finish("fail");
        await done;

        expect(promptContext.vm.files).toEqual([
            { id: "upload-1", name: "big.txt", status: "failed", error: "Too large" }
        ]);
        expect(promptContext.value()).toBeUndefined();
    });

    it("stops an upload that is removed while it runs", async () => {
        const promptContext = await setup();

        const done = promptContext.uploadFiles([new File(["x"], "notes.txt")]);
        const [upload] = promptContext.uploadCalls;
        promptContext.removeFile("upload-1");
        upload.finish("ok");
        await done;
        await flush();

        expect(upload.params.signal?.aborted).toBe(true);
        expect(promptContext.vm.files).toEqual([]);
        expect(promptContext.value()).toBeUndefined();
    });
});
