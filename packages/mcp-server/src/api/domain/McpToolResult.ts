import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";

/**
 * What a tool call returns to the client (`tools/call`). A handler's output goes out as JSON text,
 * which every client shows the model, and also as `structuredContent` when it is an object. A
 * thrown error is a result too, with `isError`, so the model reads the message and can correct
 * itself: tool errors say what to do next ("Call listContentModels…").
 */
export class McpToolResult {
    private constructor(private readonly result: CallToolResult) {}

    static fromOutput(output: unknown): McpToolResult {
        if (typeof output === "string") {
            return new McpToolResult({ content: [{ type: "text", text: output }] });
        }

        const json = JSON.stringify(output ?? null);
        const result: CallToolResult = { content: [{ type: "text", text: json }] };
        // Parsed back, so it is plain JSON (dates as strings), as the text says.
        const structured: unknown = JSON.parse(json);
        if (structured !== null && typeof structured === "object" && !Array.isArray(structured)) {
            const content: Record<string, unknown> = { ...structured };
            result.structuredContent = content;
        }
        return new McpToolResult(result);
    }

    static fromError(error: unknown): McpToolResult {
        const message = error instanceof Error ? error.message : String(error);
        return new McpToolResult({ content: [{ type: "text", text: message }], isError: true });
    }

    toCallToolResult(): CallToolResult {
        return this.result;
    }
}
