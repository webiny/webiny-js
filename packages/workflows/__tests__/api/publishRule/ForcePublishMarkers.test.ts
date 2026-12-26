import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { ForcePublishMarkers } from "~/api/features/publishRule/ForcePublishMarkers/ForcePublishMarkers.js";

const marker = { namespace: "cms.author", revisionId: "entry-1#0001" };

describe("ForcePublishMarkers", () => {
    it("reuses an open scope", async () => {
        const markers = new ForcePublishMarkers();

        await markers.run(async () => {
            await markers.run(async () => {
                markers.mark(marker);
            });

            expect(markers.isOpen()).toBe(true);
            expect(markers.has(marker)).toBe(true);
        });
    });

    it("keeps scopes apart", async () => {
        const markers = new ForcePublishMarkers();

        markers.mark(marker);
        expect(markers.isOpen()).toBe(false);
        expect(markers.has(marker)).toBe(false);

        await markers.run(async () => {
            markers.mark(marker);
        });
        const inSeparateRun = await markers.run(async () => {
            return markers.has(marker);
        });

        expect(inSeparateRun).toBe(false);
        expect(markers.has(marker)).toBe(false);
        expect(
            await markers.run(async () => {
                return markers.has({ ...marker, namespace: "cms.other" });
            })
        ).toBe(false);
    });
});
