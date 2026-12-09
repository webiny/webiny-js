import React from "react";
import { afterEach, describe, expect, it } from "vitest";
import { renderExtensions } from "@webiny/project/services/GetProjectConfigService/renderExtensions.js";
import { setProjectFeatureFlags } from "@webiny/project/services/GetProjectConfigService/FeatureFlagsContext.js";
import type { ProjectSdkParamsService } from "@webiny/project/abstractions/index.js";
import { OAuth } from "~/OAuth.js";

const sdkParams = { env: "dev" } as unknown as ProjectSdkParamsService.Params;

const renderConfig = async (children: React.ReactNode) => {
    const Extensions = () => <>{children}</>;
    return (await renderExtensions({ Extensions, sdkParams })) as Record<string, any>;
};

const asArray = (value: unknown) => (Array.isArray(value) ? value : value ? [value] : []);

const srcs = (config: Record<string, any>, type: string) => {
    return asArray(config[type]).map(ext => String(ext.src).split("/").slice(-2).join("/"));
};

describe("<OAuth />", () => {
    afterEach(() => {
        setProjectFeatureFlags({});
    });

    it("adds the API and Admin extensions and no build param without settings", async () => {
        const config = await renderConfig(<OAuth />);

        expect(srcs(config, "Api/Extension")).toEqual(["api/Extension.js"]);
        expect(srcs(config, "Admin/Extension")).toEqual(["admin/Extension.js"]);
        expect(asArray(config["Api/BuildParam"])).toEqual([]);
    });

    it("puts only the settings it is given in the build param", async () => {
        const config = await renderConfig(
            <OAuth
                grantLifetime={30 * 24 * 3600}
                clients={{ allowedRedirectHosts: ["claude.ai"], dynamicRegistration: false }}
            />
        );

        expect(asArray(config["Api/BuildParam"])).toEqual([
            {
                paramName: "OAuth",
                value: {
                    grantLifetime: 30 * 24 * 3600,
                    clients: { allowedRedirectHosts: ["claude.ai"], dynamicRegistration: false }
                }
            }
        ]);
    });

    it("lets the project's mount configure the one DefaultExtensions already added", async () => {
        const config = await renderConfig(
            <>
                <OAuth />
                <OAuth accessTokenLifetime={900} />
            </>
        );

        // The build imports each extension once, so the second mount adds nothing new to the API.
        expect(new Set(srcs(config, "Api/Extension"))).toEqual(new Set(["api/Extension.js"]));
        expect(asArray(config["Api/BuildParam"])).toEqual([
            { paramName: "OAuth", value: { accessTokenLifetime: 900 } }
        ]);
    });

    it("refuses a lifetime that isn't a positive whole number of seconds", () => {
        const schema = OAuth.def.paramsSchema as unknown as {
            safeParse: (value: unknown) => { success: boolean };
        };

        expect(schema.safeParse({ grantLifetime: 0 }).success).toBe(false);
        expect(schema.safeParse({ accessTokenLifetime: 90.5 }).success).toBe(false);
        expect(schema.safeParse({ grantLifetime: "7d" }).success).toBe(false);
        expect(schema.safeParse({ grantLifetime: 3600, accessTokenLifetime: 600 }).success).toBe(
            true
        );
    });

    it("adds nothing to the builds when the project turns OAuth off", async () => {
        setProjectFeatureFlags({ oauth: false });

        const config = await renderConfig(<OAuth grantLifetime={3600} />);

        expect(asArray(config["Api/Extension"])).toEqual([]);
        expect(asArray(config["Admin/Extension"])).toEqual([]);
        expect(asArray(config["Api/BuildParam"])).toEqual([]);
    });
});
