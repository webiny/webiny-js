import React from "react";
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { PlanetScale } from "~/PlanetScale.js";
import { TenantStoragePlanetScale } from "~/TenantStoragePlanetScale.js";
import { renderAwsConfig } from "./helpers/renderAwsConfig.js";
import { useHostingType } from "./helpers/renderAwsConfig.js";

const PARAMS = {
    host: "aws-eu-central-1-2.pg.psdb.cloud",
    branchId: "abc123def456",
    appPassword: "app-role-test-password",
    migratorPassword: "migrator-role-test-password"
};

describe("PlanetScale in a Cloudflare project", () => {
    let restoreHostingType: () => void;

    beforeEach(() => {
        restoreHostingType = useHostingType("cloudflare");
    });

    afterEach(() => {
        restoreHostingType();
    });

    it("is refused as the main storage", async () => {
        await expect(renderAwsConfig(<PlanetScale {...PARAMS} />)).rejects.toThrow(
            `"Infra/PlanetScale" is only available in AWS and standalone projects. This project's hosting type is "cloudflare".`
        );
    });

    it("is refused as a tenant storage", async () => {
        const storage = <TenantStoragePlanetScale id="s1" label="S1" {...PARAMS} />;

        await expect(renderAwsConfig(storage)).rejects.toThrow(
            `"Infra/TenantStorage/PlanetScale" is only available in AWS and standalone projects.`
        );
    });
});
