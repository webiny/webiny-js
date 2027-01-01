import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { CloudRegion } from "~/databases/CloudRegion.js";

describe("CloudRegion", () => {
    it.each(["aws:eu-central-1", "gcp:us-east4", "azure:westeurope"])("accepts %s", region => {
        expect(CloudRegion.schema.parse(region)).toBe(region);
    });

    it.each(["eu-central-1", "aws", "aws:", "other:eu-1", "aws:EU", " aws:eu-central-1"])(
        "refuses %s",
        region => {
            const { error } = CloudRegion.schema.safeParse(region);
            expect(error?.issues[0].message).toContain("Must be a cloud and its region");
        }
    );

    it("is written as Cloudflare names it", () => {
        const region = CloudRegion.of("gcp", "us-east4").toString();
        expect(region).toBe("gcp:us-east4");
        expect(CloudRegion.schema.parse(region)).toBe(region);
    });
});
