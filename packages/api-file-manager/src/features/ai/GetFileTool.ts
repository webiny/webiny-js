import { z } from "zod";
import { AiSdkToolDefinition } from "@webiny/api-core/features/ai/index.js";
import { AiSdkToolHandler } from "@webiny/api-core/features/ai/index.js";
import { GetFileUseCase } from "~/features/file/GetFile/index.js";
import { FileUrlGenerator } from "~/features/file/FileUrlGenerator/abstractions.js";
import { FileSummary } from "~/domain/file/FileSummary.js";
import type { FileSummaryDto } from "~/domain/file/FileSummary.js";

const inputSchema = z.object({
    id: z.string().describe("The file's id, as returned by listFiles or an upload tool.")
});

type Input = z.infer<typeof inputSchema>;

class GetFileToolHandlerImpl implements AiSdkToolHandler.Interface<Input> {
    constructor(
        private getFile: GetFileUseCase.Interface,
        private urlGenerator: FileUrlGenerator.Interface
    ) {}

    async execute(input: Input): Promise<FileSummaryDto> {
        const result = await this.getFile.execute(input.id);
        if (result.isFail()) {
            if (result.error.code === "FileManager/File/NotFoundError") {
                throw new Error(
                    `There is no file with id "${input.id}". Call listFiles to find the file's id.`
                );
            }
            throw new Error(`Could not read the file: ${result.error.message}`);
        }

        const url = await this.urlGenerator.generateUrl(result.value);
        const summary = FileSummary.from(result.value, url);
        return summary.toDto();
    }
}

const GetFileToolHandler = AiSdkToolHandler.createImplementation({
    implementation: GetFileToolHandlerImpl,
    dependencies: [GetFileUseCase, FileUrlGenerator]
});

class GetFileToolImpl implements AiSdkToolDefinition.Interface<Input> {
    readonly name = "getFile";
    readonly title = "Get file";
    readonly description =
        "Returns one File Manager file by id: its name, MIME type, size in bytes, URL, folder, tags and description.";
    readonly inputSchema = inputSchema;
    readonly annotations = { readOnlyHint: true, idempotentHint: true };
    readonly handler = GetFileToolHandler;
}

export const GetFileTool = AiSdkToolDefinition.createImplementation({
    implementation: GetFileToolImpl,
    dependencies: []
});
