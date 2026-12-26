import { z } from "zod";
import { AiSdkToolDefinition } from "@webiny/api-core/features/ai/index.js";
import { AiSdkToolHandler } from "@webiny/api-core/features/ai/index.js";
import { PublishPageUseCase } from "~/features/pages/PublishPage/index.js";
import { PageToolSummary } from "./PageToolSummary.js";
import type { PageToolSummaryDto } from "./PageToolSummary.js";

const inputSchema = z.object({
    id: z
        .string()
        .describe("The `id` of the page revision to publish, as returned by listPages or getPage.")
});

type Input = z.infer<typeof inputSchema>;

class PublishPageToolHandlerImpl implements AiSdkToolHandler.Interface<Input> {
    constructor(private publishPage: PublishPageUseCase.Interface) {}

    async execute(input: Input): Promise<PageToolSummaryDto> {
        const result = await this.publishPage.execute({ id: input.id });

        if (result.isFail()) {
            if (result.error.code === "WebsiteBuilder/Page/NotFound") {
                throw new Error(
                    `Page "${input.id}" was not found. Call listPages to find the page's id.`
                );
            }
            throw new Error(`Could not publish the page: ${result.error.message}`);
        }

        return PageToolSummary.fromPage(result.value).toDto();
    }
}

const PublishPageToolHandler = AiSdkToolHandler.createImplementation({
    implementation: PublishPageToolHandlerImpl,
    dependencies: [PublishPageUseCase]
});

/** Puts a page revision on the website. Needs approval: it changes what the website shows. */
class PublishPageToolImpl implements AiSdkToolDefinition.Interface<Input> {
    readonly name = "publishPage";
    readonly title = "Publish page";
    readonly description =
        "Publishes one Website Builder page revision, by its `id` from listPages or getPage, so it is what the website shows at the page's path. Returns the page with its new status. Requires user approval.";
    readonly inputSchema = inputSchema;
    readonly annotations = { readOnlyHint: false, idempotentHint: true };
    readonly handler = PublishPageToolHandler;
}

export const PublishPageTool = AiSdkToolDefinition.createImplementation({
    implementation: PublishPageToolImpl,
    dependencies: []
});
