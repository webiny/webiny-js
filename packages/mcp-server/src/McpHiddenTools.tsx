import React from "react";
import { z } from "zod";
import { defineExtension } from "@webiny/project/defineExtension/index.js";
import { BuildParam } from "@webiny/project/extensions/index.js";
import { MCP_BUILD_PARAM } from "~/api/domain/constants.js";
import type { McpConfigInput } from "~/api/domain/McpConfig.js";

/**
 * Leaves tools out of the MCP endpoint, by name: `<McpServer.HiddenTools tools={["deleteRole"]} />`.
 * The Admin assistant still offers them. The MCP server owns the `Mcp` build param this writes, so
 * a project never names it or its shape.
 */
export const McpHiddenTools = defineExtension({
    type: "Api/McpServer/HiddenTools",
    tags: { runtimeContext: "project", hosting: "all" },
    description:
        "Leave AI tools out of the project's MCP endpoint (`<api>/mcp`) by name. The Admin assistant still offers them.",
    paramsSchema: z.object({
        tools: z
            .array(z.string())
            .describe("Names of the AiSdkToolDefinition tools that MCP clients don't get.")
    }),
    render({ tools }) {
        const value: McpConfigInput = { hiddenTools: tools };
        return <BuildParam paramName={MCP_BUILD_PARAM} value={value} />;
    }
});
