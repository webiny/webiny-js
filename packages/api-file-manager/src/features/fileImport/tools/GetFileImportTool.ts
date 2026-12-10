import { z } from "zod";
import { AiSdkToolDefinition } from "@webiny/api-core/features/ai/index.js";
import { AiSdkToolHandler } from "@webiny/api-core/features/ai/index.js";
import type { FileImportDto } from "~/domain/fileImport/types.js";
import { GetFileImportUseCase } from "~/features/fileImport/getFileImport/abstractions.js";

const inputSchema = z.object({
    id: z.string().describe("The import id importFileFromUrl returned.")
});

type Input = z.infer<typeof inputSchema>;

class GetFileImportToolHandlerImpl implements AiSdkToolHandler.Interface<Input> {
    constructor(private getFileImport: GetFileImportUseCase.Interface) {}

    async execute(input: Input): Promise<FileImportDto> {
        const result = await this.getFileImport.execute(input.id);
        if (result.isFail()) {
            throw new Error(`Could not read the import: ${result.error.message}`);
        }
        return result.value;
    }
}

const GetFileImportToolHandler = AiSdkToolHandler.createImplementation({
    implementation: GetFileImportToolHandlerImpl,
    dependencies: [GetFileImportUseCase]
});

class GetFileImportToolImpl implements AiSdkToolDefinition.Interface<Input> {
    readonly name = "getFileImport";
    readonly title = "Get file import";
    readonly description =
        "Returns how a file import started with importFileFromUrl is going: `status` is `running` (call it again in a few seconds), `done` (with `file`: its id, name, type, size and URL) or `failed` (with `error`, the reason).";
    readonly inputSchema = inputSchema;
    readonly annotations = { readOnlyHint: true, idempotentHint: true };
    readonly handler = GetFileImportToolHandler;
}

export const GetFileImportTool = AiSdkToolDefinition.createImplementation({
    implementation: GetFileImportToolImpl,
    dependencies: []
});
