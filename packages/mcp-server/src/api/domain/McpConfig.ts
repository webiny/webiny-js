export interface McpConfigInput {
    // Tools to leave out of MCP, by name. The Admin assistant still offers them.
    hiddenTools?: string[];
}

/**
 * How a project configured its MCP endpoint, from the `Mcp` build param. Every registered tool is
 * offered unless the project hides it here.
 */
export class McpConfig {
    private constructor(private readonly hidden: ReadonlySet<string>) {}

    static create(input: McpConfigInput | null | undefined): McpConfig {
        const names = (input?.hiddenTools ?? []).filter(name => typeof name === "string");
        return new McpConfig(new Set(names));
    }

    hides(toolName: string): boolean {
        return this.hidden.has(toolName);
    }
}
