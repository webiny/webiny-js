import { createFeature } from "@webiny/feature/api";
import { ListPagesTool } from "./ListPagesTool.js";
import { GetPageTool } from "./GetPageTool.js";
import { PublishPageTool } from "./PublishPageTool.js";
import { UnpublishPageTool } from "./UnpublishPageTool.js";

/**
 * Website Builder tools for AI callers that read pages and publish or unpublish them. None of them
 * edits page content: the page document is too complex to edit safely as tool input.
 *
 * Not gated here, unlike `createPage`, which belongs to AI page generation. These need no AI on
 * Webiny's side, and every caller of the tool registry is gated already: the Admin assistant by
 * `aiPowerups.adminAssistant`, the MCP endpoint by `aiPowerups.mcp`. Each tool runs the page use
 * case as the calling user, so Website Builder's permissions apply as in Admin.
 */
export const WbPageToolsFeature = createFeature({
    name: "Wb/PageTools",
    register(container) {
        container.register(ListPagesTool);
        container.register(GetPageTool);
        container.register(PublishPageTool);
        container.register(UnpublishPageTool);
    }
});
