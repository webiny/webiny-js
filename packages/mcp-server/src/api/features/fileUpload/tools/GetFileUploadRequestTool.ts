import { z } from "zod";
import { AiSdkToolDefinition } from "@webiny/api-core/features/ai/index.js";
import { AiSdkToolHandler } from "@webiny/api-core/features/ai/index.js";
import { CheckFileUploadRequestUseCase } from "../abstractions.js";

const inputSchema = z.object({
    id: z.string().describe("The `id` requestFileUpload returned.")
});

type Input = z.infer<typeof inputSchema>;

class GetFileUploadRequestToolHandlerImpl implements AiSdkToolHandler.Interface<Input> {
    constructor(private checkRequest: CheckFileUploadRequestUseCase.Interface) {}

    async execute(input: Input): Promise<CheckFileUploadRequestUseCase.Output> {
        const result = await this.checkRequest.execute(input.id);
        if (result.isFail()) {
            throw new Error(result.error.message);
        }
        return result.value;
    }
}

const GetFileUploadRequestToolHandler = AiSdkToolHandler.createImplementation({
    implementation: GetFileUploadRequestToolHandlerImpl,
    dependencies: [CheckFileUploadRequestUseCase]
});

class GetFileUploadRequestToolImpl implements AiSdkToolDefinition.Interface<Input> {
    readonly name = "getFileUploadRequest";
    readonly title = "Check a file upload request";
    readonly description =
        "Checks on a requestFileUpload link: `pending` while the user hasn't uploaded yet, `uploaded` with the file (its id, name, type, size and URL), or `expired`, in which case ask again with requestFileUpload. If it is still pending, ask the user whether they have uploaded the file before checking again.";
    readonly inputSchema = inputSchema;
    readonly annotations = { readOnlyHint: true };
    readonly availableIn = ["mcp" as const];
    readonly handler = GetFileUploadRequestToolHandler;
}

export const GetFileUploadRequestTool = AiSdkToolDefinition.createImplementation({
    implementation: GetFileUploadRequestToolImpl,
    dependencies: []
});
