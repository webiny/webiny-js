import { z } from "zod";
import { AiSdkToolDefinition } from "@webiny/api-core/features/ai/index.js";
import { AiSdkToolHandler } from "@webiny/api-core/features/ai/index.js";
import { ListFilesUseCase } from "~/features/file/ListFiles/index.js";
import { FileUrlGenerator } from "~/features/file/FileUrlGenerator/abstractions.js";
import { FileSummary } from "~/domain/file/FileSummary.js";
import type { FileSummaryDto } from "~/domain/file/FileSummary.js";

const inputSchema = z.object({
    folderId: z
        .string()
        .optional()
        .describe(
            "Only files in this folder, as returned by listFolders (type FmFile). 'root' is the top level. Omit it to list files in every folder."
        ),
    search: z.string().optional().describe("Matches the file's name and tags."),
    type: z
        .string()
        .optional()
        .describe(
            "Only files whose MIME type starts with this, e.g. 'image/' for every image or 'application/pdf'."
        ),
    tags: z.array(z.string()).optional().describe("Only files with at least one of these tags."),
    limit: z
        .number()
        .int()
        .min(1)
        .max(50)
        .optional()
        .describe("How many files to return, 1–50. Defaults to 20."),
    after: z
        .string()
        .optional()
        .describe("The `cursor` a previous call returned, for the next page of files.")
});

type Input = z.infer<typeof inputSchema>;

interface ListedFiles {
    files: FileSummaryDto[];
    meta: {
        cursor: string | null;
        hasMoreItems: boolean;
        totalCount: number;
    };
}

const DEFAULT_LIMIT = 20;

class ListFilesToolHandlerImpl implements AiSdkToolHandler.Interface<Input> {
    constructor(
        private listFiles: ListFilesUseCase.Interface,
        private urlGenerator: FileUrlGenerator.Interface
    ) {}

    async execute(input: Input): Promise<ListedFiles> {
        const where: Record<string, any> = {};
        if (input.folderId) {
            where.location = { folderId: input.folderId };
        }
        if (input.type) {
            where.type_startsWith = input.type;
        }
        if (input.tags && input.tags.length > 0) {
            where.tags_in = input.tags;
        }

        const result = await this.listFiles.execute({
            where,
            search: input.search,
            limit: input.limit ?? DEFAULT_LIMIT,
            after: input.after ?? null,
            sort: ["savedOn_DESC"]
        });
        if (result.isFail()) {
            throw new Error(`Could not list files: ${result.error.message}`);
        }

        const files: FileSummaryDto[] = [];
        for (const file of result.value.items) {
            const url = await this.urlGenerator.generateUrl(file);
            const summary = FileSummary.from(file, url);
            files.push(summary.toDto());
        }

        const { meta } = result.value;
        return {
            files,
            meta: {
                cursor: meta.cursor ?? null,
                hasMoreItems: meta.hasMoreItems,
                totalCount: meta.totalCount
            }
        };
    }
}

const ListFilesToolHandler = AiSdkToolHandler.createImplementation({
    implementation: ListFilesToolHandlerImpl,
    dependencies: [ListFilesUseCase, FileUrlGenerator]
});

class ListFilesToolImpl implements AiSdkToolDefinition.Interface<Input> {
    readonly name = "listFiles";
    readonly title = "List files";
    readonly description =
        "Lists files in the File Manager, newest first, with each file's id, name, MIME type, size in bytes, URL, folder and tags. Filter by folder, MIME type prefix, tags or a search term. When `meta.hasMoreItems` is true, call it again with `after` set to `meta.cursor` for the next page. Use a file's `url` wherever content needs the file, e.g. an entry's file field.";
    readonly inputSchema = inputSchema;
    readonly annotations = { readOnlyHint: true, idempotentHint: true };
    readonly handler = ListFilesToolHandler;
}

export const ListFilesTool = AiSdkToolDefinition.createImplementation({
    implementation: ListFilesToolImpl,
    dependencies: []
});
