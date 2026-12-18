import { z } from "zod";
import { AiSdkToolDefinition } from "@webiny/api-core/features/ai/index.js";
import { AiSdkToolHandler } from "@webiny/api-core/features/ai/index.js";
import { CreateFileUploadUseCase } from "~/features/fileUpload/CreateFileUpload/index.js";
import { UploadForm } from "~/domain/pendingUpload/UploadForm.js";

const inputSchema = z.object({
    name: z.string().min(1).describe("The file's name with its extension, e.g. 'hero.jpg'."),
    type: z
        .string()
        .optional()
        .describe(
            "The file's MIME type, e.g. 'image/jpeg'. Taken from the name's extension when omitted."
        ),
    size: z
        .number()
        .int()
        .positive()
        .describe("The file's exact size in bytes. An upload of any other size is refused."),
    folderId: z
        .string()
        .optional()
        .describe(
            "The folder to put the file in, as returned by listFolders. Omit it for the root."
        )
});

type Input = z.infer<typeof inputSchema>;

interface CreatedUpload {
    uploadId: string;
    // Send the file here as multipart/form-data: every field below, then the file as `file`.
    url: string;
    fields: Record<string, string>;
    fileField: string;
    curl: string;
    expiresAt: string;
    name: string;
    type: string;
    size: number;
}

class CreateFileUploadToolHandlerImpl implements AiSdkToolHandler.Interface<Input> {
    constructor(private createFileUpload: CreateFileUploadUseCase.Interface) {}

    async execute(input: Input): Promise<CreatedUpload> {
        const result = await this.createFileUpload.execute(input);
        if (result.isFail()) {
            throw new Error(`Could not start the upload: ${result.error.message}`);
        }

        const { upload, form } = result.value;
        const expiresAt = new Date(upload.expiresAt);
        return {
            uploadId: upload.id,
            url: form.url,
            fields: form.getFields(),
            fileField: UploadForm.FILE_FIELD,
            curl: form.toCurl(upload.type),
            expiresAt: expiresAt.toISOString(),
            name: upload.name,
            type: upload.type,
            size: upload.size
        };
    }
}

const CreateFileUploadToolHandler = AiSdkToolHandler.createImplementation({
    implementation: CreateFileUploadToolHandlerImpl,
    dependencies: [CreateFileUploadUseCase]
});

/**
 * For an agent whose sandbox can reach storage: it sends the bytes there itself, so they never go
 * through the MCP endpoint. The Admin assistant runs on Webiny's server and has no sandbox to send
 * from, so it isn't offered this.
 */
class CreateFileUploadToolImpl implements AiSdkToolDefinition.Interface<Input> {
    readonly name = "createFileUpload";
    readonly title = "Start a file upload";
    readonly description =
        "Starts an upload of a file you have locally (in your sandbox or on disk) and can send over HTTPS yourself. Returns a URL and form fields: POST them as multipart/form-data with the file last, in the `file` field (the `curl` command does exactly that; replace <path-to-file>). The upload must be exactly `size` bytes and is valid until `expiresAt`. Then call completeFileUpload with `uploadId` to create the file. If you can't make HTTP requests, use importFileFromUrl for a file that is online, uploadFileInline for a small file you write yourself, or requestFileUpload to ask the user.";
    readonly inputSchema = inputSchema;
    readonly annotations = { readOnlyHint: false };
    readonly availableIn = ["mcp" as const];
    readonly handler = CreateFileUploadToolHandler;
}

export const CreateFileUploadTool = AiSdkToolDefinition.createImplementation({
    implementation: CreateFileUploadToolImpl,
    dependencies: []
});
