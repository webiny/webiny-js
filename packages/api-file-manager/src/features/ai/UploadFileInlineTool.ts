import { z } from "zod";
import { AiSdkToolDefinition } from "@webiny/api-core/features/ai/index.js";
import { AiSdkToolHandler } from "@webiny/api-core/features/ai/index.js";
import { StoreFileUseCase } from "~/features/file/StoreFile/index.js";
import { StoreFileInput } from "~/domain/file/StoreFileInput.js";
import { InlineFileContents } from "~/domain/file/InlineFileContents.js";
import { FileSummary } from "~/domain/file/FileSummary.js";
import type { FileSummaryDto } from "~/domain/file/FileSummary.js";

const inputSchema = z.object({
    name: z.string().min(1).describe("The file's name with its extension, e.g. 'logo.svg'."),
    type: z
        .string()
        .optional()
        .describe(
            "The file's MIME type, e.g. 'image/svg+xml'. Taken from the name's extension when omitted."
        ),
    base64: z
        .string()
        .describe(
            `The file's contents, base64-encoded, with no 'data:' prefix and no line breaks. At most ${InlineFileContents.MAX_BYTES} bytes before encoding.`
        ),
    folderId: z
        .string()
        .optional()
        .describe(
            "The folder to put the file in, as returned by listFolders. Omit it for the root."
        )
});

type Input = z.infer<typeof inputSchema>;

class UploadFileInlineToolHandlerImpl implements AiSdkToolHandler.Interface<Input> {
    constructor(private storeFile: StoreFileUseCase.Interface) {}

    async execute(input: Input): Promise<FileSummaryDto> {
        const contents = InlineFileContents.fromBase64(input.base64);
        if (contents.isFail()) {
            throw new Error(contents.error.message);
        }

        const fileInput = StoreFileInput.fromBuffer(contents.value.toBuffer(), {
            name: input.name,
            type: input.type,
            folderId: input.folderId
        });
        const stored = await this.storeFile.execute(fileInput);
        if (stored.isFail()) {
            throw new Error(`Could not store the file: ${stored.error.message}`);
        }

        const summary = FileSummary.from(stored.value.file, stored.value.url);
        return summary.toDto();
    }
}

const UploadFileInlineToolHandler = AiSdkToolHandler.createImplementation({
    implementation: UploadFileInlineToolHandlerImpl,
    dependencies: [StoreFileUseCase]
});

/**
 * For a small file the model writes itself. Its bytes travel in the tool call, so it is capped at
 * `InlineFileContents.MAX_BYTES`; bigger files are imported from a URL.
 */
class UploadFileInlineToolImpl implements AiSdkToolDefinition.Interface<Input> {
    readonly name = "uploadFileInline";
    readonly title = "Upload a small file";
    readonly description = `Stores a small file you write yourself (an SVG, JSON, CSV, plain text) in the File Manager and returns it with its id and URL. The contents go in the call as base64, so it is only for files up to ${InlineFileContents.MAX_BYTES / 1024} KB. For anything bigger, or a file that is already online, use importFileFromUrl.`;
    readonly inputSchema = inputSchema;
    readonly annotations = { readOnlyHint: false };
    readonly handler = UploadFileInlineToolHandler;
}

export const UploadFileInlineTool = AiSdkToolDefinition.createImplementation({
    implementation: UploadFileInlineToolImpl,
    dependencies: []
});
