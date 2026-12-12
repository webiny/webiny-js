import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { DefaultTextExtractor } from "@webiny/api-core/features/ai/TextExtractor/DefaultTextExtractor.js";
import { GetFileContentsByIdUseCase } from "@webiny/api-file-manager/features/file/GetFileContentsById/index.js";
import { GetFileUseCase } from "@webiny/api-file-manager/features/file/GetFile/index.js";
import { GetUserUploadContentsUseCase } from "@webiny/api-file-manager/features/userUpload/GetUserUploadContents/index.js";
import { GetSettingsUseCase } from "~/api/features/GetSettings/index.js";
import { AiPromptContextBuilder as Abstraction } from "~/api/features/AiPromptContext/abstractions.js";
import { ProjectFileAssembler } from "~/api/features/AiPromptContext/abstractions.js";
import { AiPromptContextBuilder } from "~/api/features/AiPromptContext/AiPromptContextBuilder.js";

const NOTES = "tmp/2026-12-10/0123456789abcdef/1/notes.txt";
const OLD = "tmp/2026-12-01/0123456789abcdef/2/old.txt";
const BROKEN = "tmp/2026-12-10/0123456789abcdef/3/broken.txt";

class NotFound extends Error {
    readonly code = "FileManager/UserUpload/NotFound";
}

class Persistence extends Error {
    readonly code = "FileManager/File/PersistenceError";
}

const setup = () => {
    const reads: string[] = [];
    const container = new Container();
    container.registerInstance(GetSettingsUseCase, {
        execute: async () => Result.ok({})
    } as unknown as GetSettingsUseCase.Interface);
    container.registerInstance(ProjectFileAssembler, {} as ProjectFileAssembler.Interface);
    container.registerInstance(
        GetFileContentsByIdUseCase,
        {} as unknown as GetFileContentsByIdUseCase.Interface
    );
    container.registerInstance(GetFileUseCase, {} as unknown as GetFileUseCase.Interface);
    container.register(DefaultTextExtractor);
    container.registerInstance(GetUserUploadContentsUseCase, {
        async execute({ key }: { key: string }) {
            reads.push(key);
            if (key === NOTES) {
                return Result.ok({ key, contents: Buffer.from("Ride on Saturday.") });
            }
            if (key === BROKEN) {
                return Result.fail(new Persistence("S3 is down"));
            }
            return Result.fail(new NotFound("gone"));
        }
    } as unknown as GetUserUploadContentsUseCase.Interface);
    container.register(AiPromptContextBuilder);

    return { builder: container.resolve(Abstraction), reads };
};

describe("AiPromptContextBuilder, uploaded files", () => {
    it("reads an uploaded file by its key, as text the model can read", async () => {
        const { builder } = setup();

        const context = await builder.execute({
            uploadedFiles: [{ key: NOTES, name: "notes.txt", type: "text/plain" }]
        });

        expect(context.additionalFiles).toEqual([
            { id: NOTES, name: "notes.txt", content: "Ride on Saturday.", tokenCount: 5 }
        ]);
        expect(context.allProjectFiles.map(file => file.id)).toEqual([NOTES]);
    });

    it("keeps a deleted upload in the list, with a note the model passes on", async () => {
        const { builder } = setup();

        const context = await builder.execute({
            uploadedFiles: [{ key: OLD, name: "old.txt", type: "text/plain" }]
        });

        expect(context.additionalFiles).toHaveLength(1);
        expect(context.additionalFiles[0].content).toContain("no longer available");
        expect(context.warnings).toEqual([]);
    });

    it("leaves out a file it could not read, with a warning", async () => {
        const { builder } = setup();

        const context = await builder.execute({
            uploadedFiles: [{ key: BROKEN, name: "broken.txt", type: "text/plain" }]
        });

        expect(context.additionalFiles).toEqual([]);
        expect(context.warnings).toEqual(['Failed to load uploaded file "broken.txt": S3 is down']);
    });

    it("does not read a type it can't turn into text", async () => {
        const { builder, reads } = setup();

        const context = await builder.execute({
            uploadedFiles: [{ key: NOTES, name: "photo.png", type: "image/png" }]
        });

        expect(context.additionalFiles).toEqual([]);
        expect(reads).toEqual([]);
        expect(context.warnings[0]).toContain('unsupported type "image/png"');
    });
});
