import React from "react";
import path from "path";
import { afterEach, describe, expect, it } from "vitest";
import { Container } from "@webiny/di";
import { BuildParam } from "@webiny/api-core/features/buildParams/index.js";
import { createRegisterRootExtensionPlugin, registerRootExtensions } from "@webiny/handler";
import { registerExtension } from "@webiny/project/utils/registerExtension.js";
import { renderExtensions } from "@webiny/project/services/GetProjectConfigService/renderExtensions.js";
import type { ProjectSdkParamsService } from "@webiny/project/abstractions/index.js";
import {
    resolveSqlConnectionErrorHandlers,
    type SqlConnectionErrorHandler,
    SqlConnectionErrorHandlers,
    SqlConnectionTypeBuildParam
} from "@webiny/api-core-sql";
import { SupabaseConnectionErrors } from "@webiny/supabase/api/index.js";
import { PgBouncerConnectionErrorHandler, PlanetScaleConnectionErrors } from "~/api/index.js";
import { PlanetScale } from "~/PlanetScale.js";
import { TenantStoragePlanetScale } from "~/TenantStoragePlanetScale.js";
import { renderAwsConfig, useHostingType } from "./helpers/renderAwsConfig.js";

/**
 * PlanetScale's connections ask PlanetScale's error handlers, and only theirs: each PlanetScale
 * storage names the `planetscale` connection type in its `SqlConnectionType/<storage id>` build
 * param, and the API's root extension registers that type with Webiny's PgBouncer handler.
 *
 * A storage's connections get the handlers `resolveSqlConnectionErrorHandlers` returns for it, on AWS
 * and in standalone (`createPgStorage`, and the AWS schema setup's connections: see the tests of
 * `@webiny/api-storage-pg` and `@webiny/api-composition-aws-pg`), and the retry asks them before
 * Postgres's own rules, which know no pooler. Here: what that resolver returns for PlanetScale's
 * storages, and what PlanetScale's handlers decide.
 */

/* What PgBouncer sent in the PlanetScale spike (Phase 3), verbatim: all FATAL 08P01. */
const PGBOUNCER = {
    clientLimit: { code: "08P01", message: "no more connections allowed (max_client_conn)" },
    serverLoginFailing: {
        code: "08P01",
        message:
            "server login has been failing, cached error: remaining connection slots are reserved for roles with the SUPERUSER attribute (server_login_retry)"
    },
    serverConnCrashed: { code: "08P01", message: "server conn crashed?" },
    // As knex reports it: the statement in front of the server's message.
    rollbackServerConnCrashed: { code: "08P01", message: "ROLLBACK - server conn crashed?" },
    wrongPassword: { code: "08P01", message: "SASL authentication failed" },
    loginFailingWrongPassword: {
        code: "08P01",
        message:
            'server login has been failing, cached error: password authentication failed for user "webiny_app"'
    },
    loginFailingNoRole: {
        code: "08P01",
        message: 'server login has been failing, cached error: role "webiny_gone" does not exist'
    },
    queryWaitTimeout: { code: "08P01", message: "query_wait_timeout" }
};

/* Postgres itself, with no slot left for a non-superuser. */
const TOO_MANY_CONNECTIONS = {
    code: "53300",
    message: "remaining connection slots are reserved for roles with the SUPERUSER attribute"
};

/* What Supavisor sends a client beyond its client limit. */
const EMAXCONN = {
    code: "XX000",
    message: "(EMAXCONN) max client connections reached, limit: 200"
};

/* The API's root after its build params and root extensions, as `extensions.ts` lists them. */
const apiRoot = async (types: Record<string, string>) => {
    const container = new Container();
    for (const [storage, type] of Object.entries(types)) {
        container.registerInstance(BuildParam, {
            key: SqlConnectionTypeBuildParam.forStorage(storage).key,
            value: type
        });
    }
    await registerRootExtensions(container, [
        createRegisterRootExtensionPlugin(ctx => {
            registerExtension(ctx.container, PlanetScaleConnectionErrors);
        }),
        createRegisterRootExtensionPlugin(ctx => {
            registerExtension(ctx.container, SupabaseConnectionErrors);
        })
    ]);
    return container;
};

const decide = (handlers: SqlConnectionErrorHandlers, error: unknown, storage = "default") => {
    return handlers.decide({
        error,
        operation: "transaction",
        attempt: 0,
        storage
    });
};

const pgBouncer = SqlConnectionErrorHandlers.from([
    new Container().resolveImplementation(PgBouncerConnectionErrorHandler)
]);

describe("PlanetScale's PgBouncer handler", () => {
    it("retries PgBouncer's client limit, failing server login and crashed server connection", () => {
        for (const error of [
            PGBOUNCER.clientLimit,
            PGBOUNCER.serverLoginFailing,
            PGBOUNCER.serverConnCrashed,
            PGBOUNCER.rollbackServerConnCrashed
        ]) {
            expect(decide(pgBouncer, error)?.action, error.message).toBe("retry");
        }
    });

    it("logs the client limit as what it is", () => {
        expect(decide(pgBouncer, PGBOUNCER.clientLimit)).toMatchObject({
            action: "retry",
            log: {
                retrying: expect.stringContaining("max_client_conn"),
                gaveUp: expect.stringContaining("max_client_conn")
            }
        });
    });

    it("fails a refused login at once, also one PgBouncer hands on as its cached error", () => {
        for (const error of [
            PGBOUNCER.wrongPassword,
            PGBOUNCER.loginFailingWrongPassword,
            PGBOUNCER.loginFailingNoRole
        ]) {
            expect(decide(pgBouncer, error), error.message).toEqual({ action: "fail" });
        }
    });

    it("has no opinion on query_wait_timeout, 53300 or another provider's errors", () => {
        for (const error of [PGBOUNCER.queryWaitTimeout, TOO_MANY_CONNECTIONS, EMAXCONN]) {
            expect(decide(pgBouncer, error), error.message).toBeUndefined();
        }
    });
});

describe("a storage's connection error handlers", () => {
    it("on a planetscale storage: PgBouncer's three errors are retried, a wrong password fails at once", async () => {
        const root = await apiRoot({ default: "planetscale" });
        const handlers = resolveSqlConnectionErrorHandlers(root, "default");

        expect(handlers.size).toBe(1);
        for (const error of [
            PGBOUNCER.clientLimit,
            PGBOUNCER.serverLoginFailing,
            PGBOUNCER.serverConnCrashed
        ]) {
            expect(decide(handlers, error)?.action, error.message).toBe("retry");
        }
        expect(decide(handlers, PGBOUNCER.wrongPassword)).toEqual({ action: "fail" });
        expect(decide(handlers, TOO_MANY_CONNECTIONS)).toBeUndefined();
    });

    it("on a storage with no type: no handler, so none of PgBouncer's three is retried", async () => {
        const root = await apiRoot({ default: "planetscale" });

        // Only Postgres's own rules decide for it, and they know no pooler's errors.
        expect(resolveSqlConnectionErrorHandlers(root, "aurora-1")).toBe(
            SqlConnectionErrorHandlers.none()
        );
    });

    it("with a PlanetScale default and a Supabase tenant storage, each asks only its own provider's", async () => {
        const root = await apiRoot({
            default: "planetscale",
            "ps-s1": "planetscale",
            "sb-s1": "supabase"
        });
        const providerOf = (storage: string) => {
            const handlers = resolveSqlConnectionErrorHandlers(root, storage);
            return {
                pgBouncer: decide(handlers, PGBOUNCER.serverConnCrashed, storage)?.action,
                supavisor: decide(handlers, EMAXCONN, storage)?.action,
                wrongPassword: decide(handlers, PGBOUNCER.wrongPassword, storage)?.action
            };
        };

        const PLANETSCALE = { pgBouncer: "retry", supavisor: undefined, wrongPassword: "fail" };
        expect(providerOf("default")).toEqual(PLANETSCALE);
        expect(providerOf("ps-s1")).toEqual(PLANETSCALE);
        // A PlanetScale `fail` never reaches a Supabase connection.
        expect(providerOf("sb-s1")).toEqual({
            pgBouncer: undefined,
            supavisor: "retry",
            wrongPassword: undefined
        });
    });

    it("let a project add its own handler to PlanetScale's abstraction, which only PlanetScale storages ask", async () => {
        const root = await apiRoot({ default: "planetscale", "sb-s1": "supabase" });
        const { PlanetScaleConnectionErrorHandler } = await import("~/api/index.js");
        const own: SqlConnectionErrorHandler.Interface = {
            handle: ({ error }) =>
                (error as { code?: string }).code === "53300" ? { action: "retry" } : undefined
        };
        root.registerInstance(PlanetScaleConnectionErrorHandler, own);

        expect(resolveSqlConnectionErrorHandlers(root, "default").includes(own)).toBe(true);
        expect(resolveSqlConnectionErrorHandlers(root, "sb-s1").includes(own)).toBe(false);
    });

    it("stop the API when a storage names planetscale but the type isn't registered", () => {
        const root = new Container();
        root.registerInstance(BuildParam, {
            key: SqlConnectionTypeBuildParam.forStorage("ps-s1").key,
            value: "planetscale"
        });

        expect(() => resolveSqlConnectionErrorHandlers(root, "ps-s1")).toThrow(
            /Storage "ps-s1" uses the SQL connection type "planetscale".*no connection type of that name is registered/
        );
    });
});

const asArray = (value: unknown) => (Array.isArray(value) ? value : value ? [value] : []);

const sdkParams = { env: "dev" } as unknown as ProjectSdkParamsService.Params;

const BRANCH = "abc123def456";
const PARAMS = {
    host: "aws-eu-central-1-2.pg.psdb.cloud",
    branchId: BRANCH,
    appPassword: "app-role-test-password",
    migratorPassword: "migrator-role-test-password"
};

describe("the rendered config", () => {
    let restoreHostingType: (() => void) | undefined;

    afterEach(() => {
        restoreHostingType?.();
        restoreHostingType = undefined;
    });

    const tenant = {
        ...PARAMS,
        id: "ps-s1",
        label: "PlanetScale S1",
        schema: "webiny_s1",
        appRole: "webiny_s1_app",
        migratorRole: "webiny_s1_migrator"
    };

    const render = async (hostingType: "aws" | "standalone") => {
        restoreHostingType = useHostingType(hostingType);
        const children = (
            <>
                <PlanetScale {...PARAMS} />
                <TenantStoragePlanetScale {...tenant} />
            </>
        );
        if (hostingType === "aws") {
            return renderAwsConfig(children);
        }
        const Extensions = () => children;
        return (await renderExtensions({ Extensions, sdkParams })) as Record<string, any>;
    };

    for (const hostingType of ["aws", "standalone"] as const) {
        it(`names each storage's connection type in its own build param (${hostingType})`, async () => {
            const config = await render(hostingType);

            const params = asArray(config["Api/BuildParam"]).filter(
                (param: { paramName: string }) => param.paramName.startsWith("SqlConnectionType/")
            );
            expect(params).toEqual([
                { paramName: "SqlConnectionType/default", value: "planetscale" },
                { paramName: "SqlConnectionType/ps-s1", value: "planetscale" }
            ]);
        });

        it(`adds the root extension that registers the type and its handler (${hostingType})`, async () => {
            const config = await render(hostingType);

            const roots = asArray(config["Api/Extension"]).filter(
                (extension: { root?: boolean }) => extension.root
            );
            // Every PlanetScale storage renders it; the API imports it once.
            expect(roots.length).toBeGreaterThan(0);
            for (const extension of roots) {
                expect(extension).toMatchObject({ exportName: "PlanetScaleConnectionErrors" });
                expect(path.basename(extension.src)).toBe("PlanetScaleConnectionErrors.js");
            }
        });
    }
});
