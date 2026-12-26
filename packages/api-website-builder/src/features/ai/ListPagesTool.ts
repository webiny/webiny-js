import { z } from "zod";
import { AiSdkToolDefinition } from "@webiny/api-core/features/ai/index.js";
import { AiSdkToolHandler } from "@webiny/api-core/features/ai/index.js";
import type { CmsEntryListWhere } from "@webiny/api-headless-cms/types/index.js";
import { ListPagesUseCase } from "~/features/pages/ListPages/index.js";
import { PageToolSummary } from "./PageToolSummary.js";
import type { PageToolSummaryDto } from "./PageToolSummary.js";

const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;

const inputSchema = z.object({
    search: z
        .string()
        .optional()
        .describe("Words to look for in the page's title or path, e.g. 'pricing'."),
    folderId: z
        .string()
        .optional()
        .describe(
            "Only pages in this folder, as returned by listFolders (type 'WbPage'). 'root' is the top level. Omit it for pages in every folder."
        ),
    status: z
        .enum(["draft", "published", "unpublished"])
        .optional()
        .describe("Only pages whose latest revision has this status."),
    limit: z
        .number()
        .int()
        .min(1)
        .max(MAX_LIMIT)
        .optional()
        .describe(`How many pages to return, ${DEFAULT_LIMIT} by default, ${MAX_LIMIT} at most.`),
    after: z
        .string()
        .optional()
        .describe("The `meta.cursor` of the previous call, for the next page of results.")
});

type Input = z.infer<typeof inputSchema>;

interface ListedPages {
    pages: PageToolSummaryDto[];
    meta: {
        cursor: string | null;
        hasMoreItems: boolean;
        totalCount: number;
    };
}

class ListPagesToolHandlerImpl implements AiSdkToolHandler.Interface<Input> {
    constructor(private listPages: ListPagesUseCase.Interface) {}

    async execute(input: Input): Promise<ListedPages> {
        const where: CmsEntryListWhere = {};
        if (input.folderId) {
            where.location = { folderId: input.folderId };
        }
        if (input.status) {
            where.status = input.status;
        }

        const result = await this.listPages.execute({
            where,
            sort: ["savedOn_DESC"],
            limit: input.limit ?? DEFAULT_LIMIT,
            after: input.after ?? null,
            search: input.search
        });

        if (result.isFail()) {
            throw new Error(`Could not list pages: ${result.error.message}`);
        }

        const { pages, meta } = result.value;
        const summaries = pages.map(page => PageToolSummary.fromPage(page).toDto());

        return {
            pages: summaries,
            meta: {
                cursor: meta.cursor,
                hasMoreItems: meta.hasMoreItems,
                totalCount: meta.totalCount
            }
        };
    }
}

const ListPagesToolHandler = AiSdkToolHandler.createImplementation({
    implementation: ListPagesToolHandlerImpl,
    dependencies: [ListPagesUseCase]
});

/** Lists Website Builder pages, newest change first, each as its latest revision. */
class ListPagesToolImpl implements AiSdkToolDefinition.Interface<Input> {
    readonly name = "listPages";
    readonly title = "List pages";
    readonly description =
        "Lists Website Builder pages, most recently changed first. Each page is its latest revision: `id` (the revision id that getPage, publishPage and unpublishPage take), `entryId`, `title`, `path`, `status` (draft, published or unpublished), `version`, `folderId`, and `live`, the revision that is on the website (`null` when none is). Filter by `search`, `folderId` or `status`; when `meta.hasMoreItems` is true, call it again with `after` set to `meta.cursor`. Page content isn't returned or edited by any tool.";
    readonly inputSchema = inputSchema;
    readonly annotations = { readOnlyHint: true, idempotentHint: true };
    readonly handler = ListPagesToolHandler;
}

export const ListPagesTool = AiSdkToolDefinition.createImplementation({
    implementation: ListPagesToolImpl,
    dependencies: []
});
