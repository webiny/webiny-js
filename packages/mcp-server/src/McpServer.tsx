import React from "react";
import { ApiExtension } from "@webiny/project/extensions/index.js";
import { AdminExtension } from "@webiny/project/extensions/index.js";
import { ExtensionDefinitions } from "@webiny/project/extensions/index.js";
import { FeatureFlag } from "@webiny/project";
import { McpHiddenTools } from "./McpHiddenTools.js";

/**
 * The project's own remote MCP server, at `<api>/mcp`. Outside agents (claude.ai, Claude Desktop,
 * ChatGPT, Claude Code) add it as a connector, sign in through Webiny's OAuth server, and call the
 * tools the project registers as `AiSdkToolDefinition`s: the same ones the Admin assistant has.
 *
 * It needs the OAuth server, so a project that turns OAuth off (`oauth: false`) leaves it out of the
 * build. The rest of the gate is at runtime, on the `aiPowerups.mcp` flag, which the API checks when
 * it registers its features. The licence can't sell it yet, so the project's config decides: it is
 * off until the project sets `aiPowerups: { mcp: true }`.
 *
 * Every project mounts it through `DefaultExtensions`, so it takes no props. A project configures
 * it with `<McpServer.HiddenTools tools={[...]} />` in its `webiny.config.tsx`.
 */
const McpServerExtension = () => {
    return (
        <>
            <ExtensionDefinitions src={import.meta.dirname + "/definitions.js"} />
            <FeatureFlag.CanUseOAuth>
                <ApiExtension src={import.meta.dirname + "/api/Extension.js"} />
                <AdminExtension src={import.meta.dirname + "/admin/Extension.js"} />
            </FeatureFlag.CanUseOAuth>
        </>
    );
};

export const McpServer = Object.assign(McpServerExtension, { HiddenTools: McpHiddenTools });
