import React from "react";
import { BuildParam } from "@webiny/api-core/features/buildParams/index.js";
import { createRegisterBuildParamPlugin } from "@webiny/handler";
import { createRegisterExtensionPlugin } from "@webiny/handler";
import { PlanetScale } from "@webiny/planetscale";
import { TenantStoragePlanetScale } from "@webiny/planetscale";
import type { ProjectSdkParamsService } from "@webiny/project/abstractions/index.js";
import type { IHydratedProjectConfig } from "@webiny/project/abstractions/models/index.js";
import { ProjectConfigModel } from "@webiny/project/models/ProjectConfigModel.js";
import { renderExtensions } from "@webiny/project/services/GetProjectConfigService/renderExtensions.js";
import { registerExtension } from "@webiny/project/utils/registerExtension.js";
import { CloudflareDatabases } from "@webiny/project-extensions-cloudflare";
import { vi } from "vitest";

const MAIN = {
    host: "aws-eu-central-1-2.pg.psdb.cloud",
    branchId: "abc123def456",
    // The schema the test's database has.
    schema: "public",
    appPassword: "app-password",
    migratorPassword: "migrator-password"
};

const TENANT = {
    ...MAIN,
    id: "s1",
    label: "S1",
    schema: "webiny_s1",
    appRole: "webiny_s1_app",
    migratorRole: "webiny_s1_migrator"
};

const toArray = (value: any): any[] => (Array.isArray(value) ? value : [value]);

/*
 * What the PlanetScale components give a project on Cloudflare: the databases its deploy reads, and
 * what they add to the API, loaded as the build loads it.
 */
export const renderPlanetScale = async () => {
    vi.stubEnv("WEBINY_HOSTING_TYPE", "cloudflare");
    const Extensions = () => (
        <>
            <PlanetScale {...MAIN} />
            <TenantStoragePlanetScale {...TENANT} />
        </>
    );
    const sdkParams = { env: "dev" } as unknown as ProjectSdkParamsService.Params;
    const rendered: Record<string, any> = await renderExtensions({ Extensions, sdkParams });
    vi.stubEnv("WEBINY_HOSTING_TYPE", undefined);

    const hydrated: Record<string, unknown> = {};
    for (const [type, value] of Object.entries(rendered)) {
        hydrated[type] = toArray(value).map(params => ({ params }));
    }
    const projectConfig = ProjectConfigModel.create(hydrated as IHydratedProjectConfig, {
        undefinedTypes: []
    });

    const buildParams = toArray(rendered["Api/BuildParam"]).map(({ paramName, value }) => {
        return createRegisterBuildParamPlugin(ctx => {
            ctx.container.registerInstance(BuildParam, { key: paramName, value });
        });
    });
    // Both components render the same one.
    const [{ src, exportName }] = toArray(rendered["Api/Extension"]);
    const module = await import(src);
    const errors = createRegisterExtensionPlugin(ctx => {
        registerExtension(ctx.container, module[exportName]);
    });

    return {
        databases: CloudflareDatabases.fromProjectConfig(projectConfig),
        extensions: [...buildParams, errors]
    };
};
