import { z } from "zod";
import { AiSdkToolDefinition } from "@webiny/api-core/features/ai/index.js";
import { AiSdkToolHandler } from "@webiny/api-core/features/ai/index.js";
import { CompleteFileUploadUseCase } from "~/features/fileUpload/CompleteFileUpload/index.js";
import { FileSummary } from "~/domain/file/FileSummary.js";
import type { FileSummaryDto } from "~/domain/file/FileSummary.js";

const inputSchema = z.object({
    uploadId: z.string().describe("The `uploadId` createFileUpload returned.")
});

type Input = z.infer<typeof inputSchema>;

class CompleteFileUploadToolHandlerImpl implements AiSdkToolHandler.Interface<Input> {
    constructor(private completeFileUpload: CompleteFileUploadUseCase.Interface) {}

    async execute(input: Input): Promise<FileSummaryDto> {
        const result = await this.completeFileUpload.execute(input.uploadId);
        if (result.isFail()) {
            throw new Error(result.error.message);
        }

        const summary = FileSummary.from(result.value.file, result.value.url);
        return summary.toDto();
    }
}

const CompleteFileUploadToolHandler = AiSdkToolHandler.createImplementation({
    implementation: CompleteFileUploadToolHandlerImpl,
    dependencies: [CompleteFileUploadUseCase]
});

class CompleteFileUploadToolImpl implements AiSdkToolDefinition.Interface<Input> {
    readonly name = "completeFileUpload";
    readonly title = "Complete a file upload";
    readonly description =
        "Finishes an upload started with createFileUpload, once the file has been sent: checks the stored file has the declared size and type, then creates it in the File Manager and returns it with its id and URL. A file that doesn't match is deleted, and you start again with createFileUpload.";
    readonly inputSchema = inputSchema;
    readonly annotations = { readOnlyHint: false };
    readonly availableIn = ["mcp" as const];
    readonly handler = CompleteFileUploadToolHandler;
}

export const CompleteFileUploadTool = AiSdkToolDefinition.createImplementation({
    implementation: CompleteFileUploadToolImpl,
    dependencies: []
});
