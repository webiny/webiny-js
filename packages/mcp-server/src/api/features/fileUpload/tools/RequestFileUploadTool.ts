import { z } from "zod";
import { AiSdkToolDefinition } from "@webiny/api-core/features/ai/index.js";
import { AiSdkToolHandler } from "@webiny/api-core/features/ai/index.js";
import { FileUploadRequest } from "~/api/domain/FileUploadRequest.js";
import { RequestFileUploadUseCase } from "../abstractions.js";

const inputSchema = z.object({
    name: z
        .string()
        .optional()
        .describe(
            "What the file is, e.g. 'hero image for the Summer Sale article'. Shown to the user."
        ),
    folderId: z
        .string()
        .optional()
        .describe("The folder the user's file should go in, as returned by listFolders."),
    note: z
        .string()
        .max(FileUploadRequest.MAX_NOTE_LENGTH)
        .optional()
        .describe("A short message to the user on the upload page, e.g. which file you need.")
});

type Input = z.infer<typeof inputSchema>;

class RequestFileUploadToolHandlerImpl implements AiSdkToolHandler.Interface<Input> {
    constructor(private requestFileUpload: RequestFileUploadUseCase.Interface) {}

    async execute(input: Input): Promise<RequestFileUploadUseCase.Output> {
        const result = await this.requestFileUpload.execute(input);
        if (result.isFail()) {
            throw new Error(result.error.message);
        }
        return result.value;
    }
}

const RequestFileUploadToolHandler = AiSdkToolHandler.createImplementation({
    implementation: RequestFileUploadToolHandlerImpl,
    dependencies: [RequestFileUploadUseCase]
});

/**
 * Hands the person an Admin link to upload a file the agent can't pass on itself, such as one they
 * attached in a chat app. MCP-only: someone in the Admin assistant is already in Admin.
 */
class RequestFileUploadToolImpl implements AiSdkToolDefinition.Interface<Input> {
    readonly name = "requestFileUpload";
    readonly title = "Ask the user to upload a file";
    readonly description = `Asks the user to upload a file in Webiny, for when the file is with them (for example attached in this chat, or on their computer) and you can't send it yourself. Returns a link: show it to the user and ask them to open it and drop the file there. Then call getFileUploadRequest with the returned \`id\` to get the file once they have uploaded it. The link expires after ${FileUploadRequest.LIFETIME_MS / 60000} minutes.`;
    readonly inputSchema = inputSchema;
    readonly annotations = { readOnlyHint: false };
    readonly availableIn = ["mcp" as const];
    readonly handler = RequestFileUploadToolHandler;
}

export const RequestFileUploadTool = AiSdkToolDefinition.createImplementation({
    implementation: RequestFileUploadToolImpl,
    dependencies: []
});
