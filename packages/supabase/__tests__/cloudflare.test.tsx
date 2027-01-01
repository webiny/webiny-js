import React from "react";
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { Supabase } from "~/Supabase.js";
import { TenantStorageSupabase } from "~/TenantStorageSupabase.js";
import { renderAwsConfig } from "./helpers/renderAwsConfig.js";
import { useHostingType } from "./helpers/renderAwsConfig.js";

const PARAMS = {
    poolerHost: "aws-0-eu-west-1.pooler.supabase.com",
    projectRef: "abcdefghijklmnopqrst",
    appPassword: "app-role-test-password",
    migratorPassword: "migrator-role-test-password"
};

describe("Supabase in a Cloudflare project", () => {
    let restoreHostingType: () => void;

    beforeEach(() => {
        restoreHostingType = useHostingType("cloudflare");
    });

    afterEach(() => {
        restoreHostingType();
    });

    it("is refused as the main storage", async () => {
        await expect(renderAwsConfig(<Supabase {...PARAMS} />)).rejects.toThrow(
            `"Infra/Supabase" is only available in AWS and standalone projects. This project's hosting type is "cloudflare".`
        );
    });

    it("is refused as a tenant storage", async () => {
        const storage = <TenantStorageSupabase id="s1" label="S1" {...PARAMS} />;

        await expect(renderAwsConfig(storage)).rejects.toThrow(
            `"Infra/TenantStorage/Supabase" is only available in AWS and standalone projects.`
        );
    });
});
