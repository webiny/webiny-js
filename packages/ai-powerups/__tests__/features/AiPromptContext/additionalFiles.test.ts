import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { TextExtractor } from "@webiny/api-core/features/ai/index.js";
import { GetFileContentsByIdUseCase } from "@webiny/api-file-manager/features/file/GetFileContentsById/index.js";
import { GetFileUseCase } from "@webiny/api-file-manager/features/file/GetFile/index.js";
import { GetUserUploadContentsUseCase } from "@webiny/api-file-manager/features/userUpload/GetUserUploadContents/index.js";
import { GetSettingsUseCase } from "~/api/features/GetSettings/index.js";
import { AiPromptContextBuilder as Abstraction } from "~/api/features/AiPromptContext/abstractions.js";
import { ProjectFileAssembler } from "~/api/features/AiPromptContext/abstractions.js";
import { AiPromptContextBuilder } from "~/api/features/AiPromptContext/AiPromptContextBuilder.js";

const FILES: Record<string, { name: string; type: string; description?: string; text: string }> = {
    good: { name: "brief.txt", type: "text/plain", description: "The brief", text: "Ship it." },
    corrupt: { name: "report.docx", type: "text/corrupt", text: "" }
};

const setup = () => {
    const container = new Container();
    container.registerInstance(GetSettingsUseCase, {
        execute: async () => Result.ok({})
    } as unknown as GetSettingsUseCase.Interface);
    container.registerInstance(ProjectFileAssembler, {} as ProjectFileAssembler.Interface);
    container.registerInstance(GetFileContentsByIdUseCase, {
        execute: async (id: string) => Result.ok({ buffer: Buffer.from(FILES[id].text) })
    } as unknown as GetFileContentsByIdUseCase.Interface);
    container.registerInstance(GetFileUseCase, {
        execute: async (id: string) => Result.ok(FILES[id])
    } as unknown as GetFileUseCase.Interface);
    // Reads every type, and fails on the corrupt one the way a broken .docx fails to unzip.
    container.registerInstance(TextExtractor, {
        canExtract: () => true,
        extract: async (bytes: Buffer, type: string) => {
            if (type === "text/corrupt") {
                throw new Error("end of central directory not found");
            }
            return { text: bytes.toString() };
        }
    } as unknown as TextExtractor.Interface);
    container.registerInstance(
        GetUserUploadContentsUseCase,
        {} as unknown as GetUserUploadContentsUseCase.Interface
    );
    container.register(AiPromptContextBuilder);

    return container.resolve(Abstraction);
};

describe("AiPromptContextBuilder, files from File Manager", () => {
    it("leaves out a file the extractor fails on, with a warning, and keeps the rest", async () => {
        const builder = setup();

        const context = await builder.execute({ additionalFileIds: ["good", "corrupt"] });

        expect(context.additionalFiles).toEqual([
            {
                id: "good",
                name: "brief.txt",
                content: "Ship it.",
                description: "The brief",
                tokenCount: 2
            }
        ]);
        expect(context.warnings).toEqual([
            'Could not read additional file "report.docx": end of central directory not found'
        ]);
    });
});
