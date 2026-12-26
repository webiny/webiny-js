import { z } from "zod";
import { AiSdkToolDefinition } from "@webiny/api-core/features/ai/index.js";
import { AiSdkToolHandler } from "@webiny/api-core/features/ai/index.js";
import { GetPageByIdUseCase } from "~/features/pages/GetPageById/index.js";
import { PageToolSummary } from "./PageToolSummary.js";
import type { PageToolDetailsDto } from "./PageToolSummary.js";

const inputSchema = z.object({
    id: z.string().describe("The page revision's `id`, as returned by listPages.")
});

type Input = z.infer<typeof inputSchema>;

class GetPageToolHandlerImpl implements AiSdkToolHandler.Interface<Input> {
    constructor(private getPageById: GetPageByIdUseCase.Interface) {}

    async execute(input: Input): Promise<PageToolDetailsDto> {
        const result = await this.getPageById.execute(input.id);

        if (result.isFail()) {
            if (result.error.code === "WebsiteBuilder/Page/NotFound") {
                throw new Error(
                    `Page "${input.id}" was not found. Call listPages to find the page's id.`
                );
            }
            throw new Error(`Could not read the page: ${result.error.message}`);
        }

        return PageToolSummary.fromPage(result.value).toDetailsDto();
    }
}

const GetPageToolHandler = AiSdkToolHandler.createImplementation({
    implementation: GetPageToolHandlerImpl,
    dependencies: [GetPageByIdUseCase]
});

/** Reads one page revision: where it stands, not its content. */
class GetPageToolImpl implements AiSdkToolDefinition.Interface<Input> {
    readonly name = "getPage";
    readonly title = "Get page";
    readonly description =
        "Reads one Website Builder page revision by its `id` from listPages: its title, path, status, version, folder, `live` (the revision on the website, `null` when none is), metadata and revision description. Page content isn't returned or edited by any tool.";
    readonly inputSchema = inputSchema;
    readonly annotations = { readOnlyHint: true, idempotentHint: true };
    readonly handler = GetPageToolHandler;
}

export const GetPageTool = AiSdkToolDefinition.createImplementation({
    implementation: GetPageToolImpl,
    dependencies: []
});
