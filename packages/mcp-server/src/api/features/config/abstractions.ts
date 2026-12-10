import { createAbstraction } from "@webiny/feature/api";

/** How the project configured its MCP endpoint (the `Mcp` build param). */
export interface IMcpConfig {
    // Whether the project hid this tool from MCP. Hiding a tool never affects the Admin assistant.
    hides(toolName: string): boolean;
}

export const McpConfig = createAbstraction<IMcpConfig>("Mcp/Config");

export namespace McpConfig {
    export type Interface = IMcpConfig;
}
