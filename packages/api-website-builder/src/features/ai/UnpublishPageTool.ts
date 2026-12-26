import { z } from "zod";
import { AiSdkToolDefinition } from "@webiny/api-core/features/ai/index.js";
import { AiSdkToolHandler } from "@webiny/api-core/features/ai/index.js";
import { UnpublishPageUseCase } from "~/features/pages/UnpublishPage/index.js";
import { PageToolSummary } from "./PageToolSummary.js";
import type { PageToolSummaryDto } from "./PageToolSummary.js";

const inputSchema = z.object({
    id: z
        .string()
        .describe(
            "The `id` of the published page revision to unpublish, as returned by listPages or getPage."
        )
});

type Input = z.infer<typeof inputSchema>;

class UnpublishPageToolHandlerImpl implements AiSdkToolHandler.Interface<Input> {
    constructor(private unpublishPage: UnpublishPageUseCase.Interface) {}

    async execute(input: Input): Promise<PageToolSummaryDto> {
        const result = await this.unpublishPage.execute({ id: input.id });

        if (result.isFail()) {
            if (result.error.code === "WebsiteBuilder/Page/NotFound") {
                throw new Error(
                    `Page "${input.id}" was not found. Call listPages to find the page's id.`
                );
            }
            throw new Error(`Could not unpublish the page: ${result.error.message}`);
        }

        return PageToolSummary.fromPage(result.value).toDto();
    }
}

const UnpublishPageToolHandler = AiSdkToolHandler.createImplementation({
    implementation: UnpublishPageToolHandlerImpl,
    dependencies: [UnpublishPageUseCase]
});

/** Takes a page off the website. Needs approval: it changes what the website shows. */
class UnpublishPageToolImpl implements AiSdkToolDefinition.Interface<Input> {
    readonly name = "unpublishPage";
    readonly title = "Unpublish page";
    readonly description =
        "Unpublishes one Website Builder page revision, by its `id` from listPages or getPage, taking the page off the website. The page and its content stay and can be published again. Requires user approval.";
    readonly inputSchema = inputSchema;
    readonly annotations = { readOnlyHint: false, idempotentHint: true };
    readonly handler = UnpublishPageToolHandler;
}

export const UnpublishPageTool = AiSdkToolDefinition.createImplementation({
    implementation: UnpublishPageToolImpl,
    dependencies: []
});
