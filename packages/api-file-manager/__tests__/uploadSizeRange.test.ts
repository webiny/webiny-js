import { describe, expect, it } from "vitest";
import { UploadSizeRange } from "~/domain/upload/UploadSizeRange.js";

describe("UploadSizeRange", () => {
    it("takes File Manager's limits", () => {
        const range = UploadSizeRange.from({ uploadMinFileSize: 10, uploadMaxFileSize: 500 });

        expect([range.min, range.max]).toEqual([10, 500]);
    });

    it("narrows the largest size to a smaller limit, never widens it", () => {
        const settings = { uploadMinFileSize: 0, uploadMaxFileSize: 500 };

        expect(UploadSizeRange.from(settings, 100).max).toBe(100);
        expect(UploadSizeRange.from(settings, 900).max).toBe(500);
    });

    it("falls back to 0 and 1 TB for settings that aren't sizes", () => {
        const settings = { uploadMinFileSize: -1, uploadMaxFileSize: Number.NaN };
        const range = UploadSizeRange.from(settings);

        expect([range.min, range.max]).toEqual([0, 1099511627776]);
    });

    it("tells whether a size is in the range", () => {
        const range = UploadSizeRange.from({ uploadMinFileSize: 10, uploadMaxFileSize: 500 });

        expect([
            range.contains(9),
            range.contains(10),
            range.contains(500),
            range.contains(501)
        ]).toEqual([false, true, true, false]);
    });
});
