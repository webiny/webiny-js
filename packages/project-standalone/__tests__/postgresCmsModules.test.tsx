import React from "react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { renderExtensions } from "@webiny/project/services/GetProjectConfigService/renderExtensions.js";
import type { ProjectSdkParamsService } from "@webiny/project/abstractions/index.js";
import {
    Pglite,
    Postgres,
    Sqlite
} from "@webiny/project-extensions-standalone/extensions/index.js";

const sdkParams = { env: "dev" } as unknown as ProjectSdkParamsService.Params;

const asArray = (value: unknown) => (Array.isArray(value) ? value : value ? [value] : []);

const apiExtensions = async (children: React.ReactNode) => {
    const Extensions = () => <>{children}</>;
    const config = (await renderExtensions({ Extensions, sdkParams })) as Record<string, any>;
    return asArray(config["Api/Extension"]).map((ext: { src: string }) => ext.src.split("/").pop());
};

const pgServer = { host: "localhost", port: 5432, user: "u", password: "p", database: "webiny" };

describe("standalone Postgres storages bring the Postgres CMS modules", () => {
    let original: string | undefined;

    beforeEach(() => {
        original = process.env.WEBINY_HOSTING_TYPE;
        process.env.WEBINY_HOSTING_TYPE = "standalone";
    });

    afterEach(() => {
        if (original === undefined) {
            delete process.env.WEBINY_HOSTING_TYPE;
        } else {
            process.env.WEBINY_HOSTING_TYPE = original;
        }
    });

    it("adds the CMS storage and the ACO folder catalog with <Infra.Postgres>", async () => {
        expect(await apiExtensions(<Postgres {...pgServer} />)).toEqual([
            "HeadlessCmsPgExtension.js",
            "AcoPgExtension.js"
        ]);
    });

    it("adds the CMS storage and the ACO folder catalog with <Infra.Pglite>", async () => {
        expect(await apiExtensions(<Pglite />)).toEqual([
            "HeadlessCmsPgExtension.js",
            "AcoPgExtension.js"
        ]);
    });

    it("adds neither with <Infra.Sqlite>", async () => {
        expect(await apiExtensions(<Sqlite filename="db.sqlite" />)).toEqual([]);
    });
});
