import { createFeature } from "@webiny/feature/api";
import { ListFilesTool } from "./ListFilesTool.js";
import { GetFileTool } from "./GetFileTool.js";
import { UploadFileInlineTool } from "./UploadFileInlineTool.js";
import { CreateFileUploadTool } from "./CreateFileUploadTool.js";
import { CompleteFileUploadTool } from "./CompleteFileUploadTool.js";

/**
 * File Manager tools for AI callers: the Admin assistant (gated by `aiPowerups.adminAssistant`) and
 * the project's MCP endpoint (gated by `aiPowerups.mcp`). Neither surface needs more than the
 * tools registered, so they aren't gated here. Every tool runs as the caller, through File
 * Manager's own use cases and permission checks.
 *
 * The presigned upload tools are MCP-only: the assistant runs on Webiny's server and has no sandbox
 * to send bytes from.
 */
export const FileManagerAiToolsFeature = createFeature({
    name: "FileManager/AiTools",
    register(container) {
        container.register(ListFilesTool);
        container.register(GetFileTool);
        container.register(UploadFileInlineTool);
        container.register(CreateFileUploadTool);
        container.register(CompleteFileUploadTool);
    }
});
