import React from "react";
import path from "path";
import { afterEach, describe, expect, it } from "vitest";
import { Container } from "@webiny/di";
import { BuildParam } from "@webiny/api-core/features/buildParams/index.js";
import { BuildParamsFeature } from "@webiny/api-core/features/buildParams/feature.js";
import { createRegisterExtensionPlugin, registerExtensions } from "@webiny/handler";
import { registerExtension } from "@webiny/project/utils/registerExtension.js";
import { renderExtensions } from "@webiny/project/services/GetProjectConfigService/renderExtensions.js";
import type { ProjectSdkParamsService } from "@webiny/project/abstractions/index.js";
import {
    attachSqlConnectionErrorHandlers,
    SqlConnectionErrorHandlers,
    SqlConnectionTypeBuildParam,
    SqlStorageConnection
} from "@webiny/api-core-sql";
import { SupabaseConnectionErrors, SupavisorConnectionErrorHandler } from "~/api/index.js";
import { Supabase } from "~/Supabase.js";
import { TenantStorageSupabase } from "~/TenantStorageSupabase.js";
import { renderAwsConfig, useHostingType } from "./helpers/renderAwsConfig.js";

/**
 * Supabase's connections ask Supabase's error handlers, and only theirs: each Supabase storage
 * names the `supabase` connection type in its `SqlConnectionType/<storage id>` build param, and the
 * plain API extension registers that type with Webiny's Supavisor handler. Supavisor's client limit
 * is retried and logged as before Phase 9, now only on Supabase's connections. That the retry asks a
 * storage's handlers, and logs their lines, is tested in `@webiny/api-storage-pg`.
 */

/* What Supavisor sends a client beyond its client limit (Phase 5 of the Supabase spike). */
const EMAXCONN = {
    code: "XX000",
    message: "(EMAXCONN) max client connections reached, limit: 200"
};
const OTHER_INTERNAL_ERROR = { code: "XX000", message: "could not read block 0" };

const handler = new Container().resolveImplementation(SupavisorConnectionErrorHandler);

const decide = (error: unknown) => {
    return SqlConnectionErrorHandlers.from([handler]).decide({
        error,
        operation: "query",
        attempt: 0,
        storage: "default"
    });
};

describe("Supabase's Supavisor handler", () => {
    it("retries EMAXCONN, and logs it as the pooler's client limit", () => {
        expect(decide(EMAXCONN)).toMatchObject({
            action: "retry",
            log: {
                retrying: expect.stringContaining("client limit is reached"),
                gaveUp: expect.stringContaining("client limit is reached")
            }
        });
    });

    it("has no opinion on other internal errors", () => {
        expect(decide(OTHER_INTERNAL_ERROR)).toBeUndefined();
    });
});

describe("a storage's connection error handlers", () => {
    /*
     * What each storage's connection gets at start: the API's root has the build params and the
     * storages' connections, and the extensions register in a child of it with a request's
     * registration, from which the handlers are read (`attachSqlConnectionErrorHandlers`).
     */
    const attached = async (types: Record<string, string>) => {
        const root = new Container();
        BuildParamsFeature.register(root);
        const got = new Map<string, SqlConnectionErrorHandlers>();
        for (const [storage, type] of Object.entries(types)) {
            if (type) {
                root.registerInstance(BuildParam, {
                    key: SqlConnectionTypeBuildParam.forStorage(storage).key,
                    value: type
                });
            }
            root.registerInstance(SqlStorageConnection, {
                storage,
                useErrorHandlers: handlers => got.set(storage, handlers)
            });
        }
        const request = root.createChildContainer();
        await registerExtensions(request, [
            createRegisterExtensionPlugin(ctx => {
                registerExtension(ctx.container, SupabaseConnectionErrors);
            })
        ]);
        attachSqlConnectionErrorHandlers({ root, requestContainer: request });
        return got;
    };

    it("on a supabase storage: EMAXCONN is retried, with its log lines", async () => {
        const got = await attached({ default: "supabase", "sb-s1": "supabase" });

        for (const storage of ["default", "sb-s1"]) {
            expect(
                got.get(storage)!.decide({
                    error: EMAXCONN,
                    operation: "query",
                    attempt: 0,
                    storage
                })
            ).toMatchObject({ action: "retry", log: { retrying: expect.any(String) } });
        }
    });

    it("on a storage with no type: no handler, so EMAXCONN isn't retried", async () => {
        const got = await attached({ default: "supabase", "aurora-1": "" });

        // Only Postgres's own rules decide for it, and they know no pooler's errors.
        expect(got.get("aurora-1")).toBe(SqlConnectionErrorHandlers.none());
    });
});

const asArray = (value: unknown) => (Array.isArray(value) ? value : value ? [value] : []);
const sdkParams = { env: "dev" } as unknown as ProjectSdkParamsService.Params;

describe("the rendered config", () => {
    let restoreHostingType: (() => void) | undefined;

    afterEach(() => {
        restoreHostingType?.();
        restoreHostingType = undefined;
    });

    const PARAMS = {
        poolerHost: "aws-0-eu-west-1.pooler.supabase.com",
        projectRef: "abcdefghijklmnopqrst",
        appPassword: "app-role-test-password",
        migratorPassword: "migrator-role-test-password"
    };

    const render = async (hostingType: "aws" | "standalone") => {
        restoreHostingType = useHostingType(hostingType);
        const children = (
            <>
                <Supabase {...PARAMS} />
                <TenantStorageSupabase
                    {...PARAMS}
                    id="sb-s1"
                    label="Supabase S1"
                    schema="webiny_s1"
                    appRole="webiny_s1_app"
                    migratorRole="webiny_s1_migrator"
                />
            </>
        );
        if (hostingType === "aws") {
            return renderAwsConfig(children);
        }
        const Extensions = () => children;
        return (await renderExtensions({ Extensions, sdkParams })) as Record<string, any>;
    };

    for (const hostingType of ["aws", "standalone"] as const) {
        it(`names each storage's connection type in its own build param, with a plain API extension (${hostingType})`, async () => {
            const config = await render(hostingType);

            const params = asArray(config["Api/BuildParam"]).filter(
                (param: { paramName: string }) => param.paramName.startsWith("SqlConnectionType/")
            );
            expect(params).toEqual([
                { paramName: "SqlConnectionType/default", value: "supabase" },
                { paramName: "SqlConnectionType/sb-s1", value: "supabase" }
            ]);

            const extensions = asArray(config["Api/Extension"]).filter(
                (extension: { src: string }) =>
                    path.basename(extension.src) === "SupabaseConnectionErrors.js"
            );
            expect(extensions.length).toBeGreaterThan(0);
            for (const extension of extensions) {
                expect(extension).toEqual({
                    src: expect.any(String),
                    exportName: "SupabaseConnectionErrors"
                });
            }
        });
    }
});
