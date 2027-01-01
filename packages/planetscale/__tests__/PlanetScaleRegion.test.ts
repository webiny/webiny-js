import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { PlanetScaleRegion } from "~/cloudflare/PlanetScaleRegion.js";

describe("PlanetScaleRegion", () => {
    it.each([
        ["aws-eu-central-1-2.pg.psdb.cloud", "aws:eu-central-1"],
        ["aws-ap-southeast-2-1.pg.psdb.cloud", "aws:ap-southeast-2"],
        ["aws-us-east-1.pg.psdb.cloud", "aws:us-east-1"],
        ["gcp-us-east4-1.pg.psdb.cloud", "gcp:us-east4"],
        ["gcp-northamerica-northeast1-1.pg.psdb.cloud", "gcp:northamerica-northeast1"],
        ["azure-westeurope-1.pg.psdb.cloud", "azure:westeurope"],
        ["azure-eastus2-1.pg.psdb.cloud", "azure:eastus2"]
    ])("reads %s as %s", (host, region) => {
        expect(PlanetScaleRegion.fromHost(host)?.toString()).toBe(region);
    });

    it.each(["abc-useast1-1.horizon.psdb.cloud", "db.example.com", "aws-.pg.psdb.cloud"])(
        "can't tell from %s",
        host => {
            expect(PlanetScaleRegion.fromHost(host)).toBeUndefined();
        }
    );
});
