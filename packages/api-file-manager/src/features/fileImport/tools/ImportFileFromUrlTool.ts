import { z } from "zod";
import { AiSdkToolDefinition } from "@webiny/api-core/features/ai/index.js";
import { AiSdkToolHandler } from "@webiny/api-core/features/ai/index.js";
import { ImportFileFromUrlUseCase } from "~/features/fileImport/importFileFromUrl/abstractions.js";

const inputSchema = z.object({
    url: z
        .string()
        .describe(
            "Public https:// URL of the file, e.g. 'https://example.com/images/hero.png'. Must be reachable on the public internet without signing in."
        ),
    name: z
        .string()
        .optional()
        .describe(
            "File name to store it under, e.g. 'hero.png'. Defaults to the URL's last path segment."
        ),
    folderId: z
        .string()
        .optional()
        .describe("Folder to put the file in, as returned by listFolders. Omit it for the root.")
});

type Input = z.infer<typeof inputSchema>;

class ImportFileFromUrlToolHandlerImpl implements AiSdkToolHandler.Interface<Input> {
    constructor(private importFileFromUrl: ImportFileFromUrlUseCase.Interface) {}

    async execute(input: Input): Promise<ImportFileFromUrlUseCase.Started> {
        const result = await this.importFileFromUrl.execute(input);
        if (result.isFail()) {
            throw new Error(`Could not start the import: ${result.error.message}`);
        }
        return result.value;
    }
}

const ImportFileFromUrlToolHandler = AiSdkToolHandler.createImplementation({
    implementation: ImportFileFromUrlToolHandlerImpl,
    dependencies: [ImportFileFromUrlUseCase]
});

/**
 * The main way to get a file into File Manager from an agent: Webiny downloads it itself, so the
 * bytes never pass through the agent or the tool call.
 */
class ImportFileFromUrlToolImpl implements AiSdkToolDefinition.Interface<Input> {
    readonly name = "importFileFromUrl";
    readonly title = "Import file from URL";
    readonly description =
        "Imports a file into the File Manager from a public https:// URL: Webiny downloads it itself, in the background. Files up to 100 MB (or the File Manager's upload limit, if lower) are accepted; URLs that point to private or local network addresses are refused. Returns an import `id` with `status: running`: call getFileImport with that id until its status is `done` (it then returns the file and its URL) or `failed` (with the reason). At most 5 imports can run at once.";
    readonly inputSchema = inputSchema;
    readonly annotations = { readOnlyHint: false, openWorldHint: true };
    readonly handler = ImportFileFromUrlToolHandler;
}

export const ImportFileFromUrlTool = AiSdkToolDefinition.createImplementation({
    implementation: ImportFileFromUrlToolImpl,
    dependencies: []
});
