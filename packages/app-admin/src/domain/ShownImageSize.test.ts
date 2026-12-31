import { describe, expect, it } from "vitest";
import { ShownImageSize } from "./ShownImageSize.js";

describe("ShownImageSize", () => {
    it.each([undefined, null, 1, 2, 3, 4])("keeps the stored size for orientation %s", value => {
        const size = ShownImageSize.fromMetadata({ width: 800, height: 400, orientation: value });

        expect(size.width).toBe(800);
        expect(size.height).toBe(400);
    });

    it.each([5, 6, 7, 8])("swaps the stored size for orientation %s", value => {
        const size = ShownImageSize.fromMetadata({ width: 800, height: 400, orientation: value });

        expect(size.width).toBe(400);
        expect(size.height).toBe(800);
    });

    it("has no size when the file has no image metadata", () => {
        const size = ShownImageSize.fromMetadata(undefined);

        expect(size.width).toBeUndefined();
        expect(size.height).toBeUndefined();
    });
});
