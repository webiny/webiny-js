import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { LexicalParser as Abstraction } from "~/api/features/WbTranslatePage/abstractions/LexicalParser.js";
import { LexicalParser } from "~/api/features/WbTranslatePage/LexicalParser.js";
import { richTextSamples } from "./mocks/richTextSamples.js";

describe("LexicalParser", () => {
    it("should turn HTML into a Lexical state, on the first call and on later ones", async () => {
        const container = new Container();
        container.register(LexicalParser);
        const parser = container.resolve(Abstraction);

        const first = await parser.parse("<p>Hello <strong>world</strong></p>");
        const second = await parser.parse("<h2>Again</h2>");

        expect(first).toMatchObject({
            root: { children: [{ children: [{ text: "Hello " }, { text: "world" }] }] }
        });
        expect(second).toMatchObject({ root: { children: [{ tag: "h2" }] } });
    });

    const container = new Container();
    container.register(LexicalParser);
    const parser = container.resolve(Abstraction);

    it.each(richTextSamples)("should turn $name into editor content", async ({ html, state }) => {
        expect(await parser.parse(html)).toEqual(state);
    });
});
