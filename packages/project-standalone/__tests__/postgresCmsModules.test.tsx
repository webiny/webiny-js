import React from "react";
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { renderExtensions } from "@webiny/project/services/GetProjectConfigService/renderExtensions.js";
import type { ProjectSdkParamsService } from "@webiny/project/abstractions/index.js";
import type { ExtensionDto } from "@webiny/project/abstractions/models/index.js";
import type { IProjectConfigDto } from "@webiny/project/abstractions/models/index.js";
import { Pglite } from "@webiny/project-extensions-standalone/extensions/index.js";
import { Postgres } from "@webiny/project-extensions-standalone/extensions/index.js";
import { Sqlite } from "@webiny/project-extensions-standalone/extensions/index.js";
import { TenantStoragePglite } from "@webiny/project-extensions-standalone/extensions/index.js";
import { TenantStoragePostgres } from "@webiny/project-extensions-standalone/extensions/index.js";

const sdkParams = { env: "dev" } as unknown as ProjectSdkParamsService.Params;

const asArray = (value: ExtensionDto | ExtensionDto[] | undefined): ExtensionDto[] => {
    if (Array.isArray(value)) {
        return value;
    }
    if (value) {
        return [value];
    }
    return [];
};

const apiExtensions = async (children: React.ReactNode) => {
    const Extensions = () => <>{children}</>;
    const config: IProjectConfigDto = await renderExtensions({ Extensions, sdkParams });
    return asArray(config["Api/Extension"]).map(ext => ext.src.split("/").pop());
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

    it("adds both with <Infra.TenantStorage.Postgres> next to a SQLite default", async () => {
        const extensions = await apiExtensions(
            <>
                <Sqlite filename="db.sqlite" />
                <TenantStoragePostgres id="pg-eu" label="Postgres EU" {...pgServer} />
            </>
        );
        expect(extensions).toEqual(["HeadlessCmsPgExtension.js", "AcoPgExtension.js"]);
    });

    it("adds both with <Infra.TenantStorage.Pglite> next to a SQLite default", async () => {
        const extensions = await apiExtensions(
            <>
                <Sqlite filename="db.sqlite" />
                <TenantStoragePglite id="local-pg" label="Local" />
            </>
        );
        expect(extensions).toEqual(["HeadlessCmsPgExtension.js", "AcoPgExtension.js"]);
    });

    it("adds neither with <Infra.Sqlite>", async () => {
        expect(await apiExtensions(<Sqlite filename="db.sqlite" />)).toEqual([]);
    });
});
