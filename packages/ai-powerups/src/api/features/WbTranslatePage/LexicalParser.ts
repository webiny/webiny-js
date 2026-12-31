import type { createHtmlToLexicalParser } from "@webiny/lexical-converter";
import { LexicalParser as Abstraction } from "./abstractions/LexicalParser.js";

class LexicalParserImpl implements Abstraction.Interface {
    private parser: ReturnType<typeof createHtmlToLexicalParser> | null = null;

    async parse(html: string): Promise<Record<string, unknown> | null> {
        try {
            // The "worker" build is a single file that runs on Node and on Cloudflare Workers.
            const { parseHTML } = await import("linkedom/worker");
            const { document } = parseHTML(
                "<!DOCTYPE html><html><head></head><body></body></html>"
            );
            document.body.innerHTML = html;
            const parser = await this.loadParser();
            return parser(document);
        } catch (error) {
            console.error("[LexicalParser] Failed to parse HTML to Lexical state:", error);
            console.error("[LexicalParser] Input HTML:", html);
            return null;
        }
    }

    private async loadParser() {
        if (!this.parser) {
            const { createHtmlToLexicalParser } = await import("@webiny/lexical-converter");
            this.parser = createHtmlToLexicalParser();
        }
        return this.parser;
    }
}

export const LexicalParser = Abstraction.createImplementation({
    implementation: LexicalParserImpl,
    dependencies: []
});
