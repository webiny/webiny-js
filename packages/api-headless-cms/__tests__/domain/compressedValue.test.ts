import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Container } from "@webiny/di";
import { CompressionHandler } from "@webiny/utils/exports/api.js";
import { CompressionFeature } from "@webiny/utils/features/compression/feature.js";
import { CompressedValue } from "~/domain/contentEntry/CompressedValue.js";

const container = new Container();
CompressionFeature.register(container);
const compression = container.resolve(CompressionHandler);

describe("CompressedValue", () => {
    it.each([["A long text"], [""], [["One", "Two"]], [[]]])("reads back %j", async text => {
        const stored = (await CompressedValue.fromText(text, compression)).toStored();
        expect(stored.compression).toBe("gzip");
        expect(stored.isArray).toBe(Array.isArray(text) ? true : undefined);

        const value = CompressedValue.parse(stored);
        expect(await value!.decompress(compression)).toEqual(text);
    });

    it("isn't made from an object of another shape", () => {
        expect(CompressedValue.parse({ compression: "gzip" })).toBeNull();
        expect(CompressedValue.parse({ compression: "gzip", value: 1 })).toBeNull();
        expect(CompressedValue.parse({ compression: "gzip", value: "a", unit: "b" })).toBeNull();
        expect(CompressedValue.parse({ compression: "gzip", value: "a", isArray: 1 })).toBeNull();
    });

    it("answers null when it can't be read", async () => {
        const text = await CompressedValue.fromText("Not a list", compression);
        const unreadable = [
            { compression: "gzip", value: "not compressed" },
            { compression: "zstd", value: "text" },
            { ...text.toStored(), isArray: true }
        ];
        for (const stored of unreadable) {
            expect(await CompressedValue.parse(stored)!.decompress(compression)).toBeNull();
        }
    });
});
