import React from "react";
import { ApiExtension } from "@webiny/project/extensions/index.js";
import { FeatureFlag } from "@webiny/project";

/**
 * The project's own remote MCP server, at `<api>/mcp`. Outside agents (claude.ai, Claude Desktop,
 * ChatGPT, Claude Code) add it as a connector, sign in through Webiny's OAuth server, and call the
 * tools the project registers as `AiSdkToolDefinition`s: the same ones the Admin assistant has.
 *
 * It needs the OAuth server, so a project that turns OAuth off (`oauth: false`) leaves it out of the
 * build. The rest of the gate is at runtime: it is an AI Power-Ups feature (`aiPowerups.mcp`), which
 * the API checks against the live licence when it registers its features, so a licence bought after
 * the last deploy turns it on without a redeploy. `aiPowerups: { mcp: false }` turns it off.
 */
export const McpServer = () => {
    return (
        <FeatureFlag.CanUseOAuth>
            <ApiExtension src={import.meta.dirname + "/api/Extension.js"} />
        </FeatureFlag.CanUseOAuth>
    );
};
