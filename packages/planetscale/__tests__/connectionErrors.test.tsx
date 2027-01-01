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
    type SqlConnectionErrorHandler,
    SqlConnectionErrorHandlers,
    SqlConnectionTypeBuildParam,
    SqlStorageConnection
} from "@webiny/api-core-sql";
import { createFeature } from "@webiny/feature/api";
import { SupabaseConnectionErrors } from "@webiny/supabase/api/index.js";
import { PgBouncerConnectionErrorHandler, PlanetScaleConnectionErrors } from "~/api/index.js";
import { PlanetScale } from "~/PlanetScale.js";
import { TenantStoragePlanetScale } from "~/TenantStoragePlanetScale.js";
import { renderAwsConfig, useHostingType } from "./helpers/renderAwsConfig.js";

/**
 * PlanetScale's connections ask PlanetScale's error handlers, and only theirs: each PlanetScale
 * storage names the `planetscale` connection type in its `SqlConnectionType/<storage id>` build
 * param, and a plain API extension registers that type with Webiny's PgBouncer handler.
 *
 * Extensions register per request, so the API reads the types and handlers at start from a child of
 * its root with a request's registration, and hands each storage's connection its handlers
 * (`attachSqlConnectionErrorHandlers`), on AWS and in standalone (see the tests of
 * `@webiny/api-storage-pg`, `@webiny/api-composition-aws-pg` and
 * `@webiny/api-composition-standalone-sql`). The retry asks them before Postgres's own rules, which
 * know no pooler. Here: what PlanetScale's storages get, and what PlanetScale's handlers decide.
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

/*
 * The API at start: its root, with the build params, and a child of it with a request's
 * registration, where the plain extensions (`extensions.ts`) registered. `extensions` are more
 * features a project adds the same way.
 */
const apiAtStart = async (
    types: Record<string, string>,
    extensions: Parameters<typeof registerExtension>[1][] = []
) => {
    const root = new Container();
    BuildParamsFeature.register(root);
    for (const [storage, type] of Object.entries(types)) {
        root.registerInstance(BuildParam, {
            key: SqlConnectionTypeBuildParam.forStorage(storage).key,
            value: type
        });
    }
    const request = root.createChildContainer();
    await registerExtensions(
        request,
        [PlanetScaleConnectionErrors, SupabaseConnectionErrors, ...extensions].map(extension =>
            createRegisterExtensionPlugin(ctx => {
                registerExtension(ctx.container, extension);
            })
        )
    );
    return { root, request };
};

/* What each storage's connection gets at start, as a storage registers its connection in the root. */
const attached = async (
    types: Record<string, string>,
    extensions: Parameters<typeof registerExtension>[1][] = []
) => {
    const { root, request } = await apiAtStart(types, extensions);
    const got = new Map<string, SqlConnectionErrorHandlers>();
    for (const storage of Object.keys(types)) {
        root.registerInstance(SqlStorageConnection, {
            storage,
            useErrorHandlers: handlers => got.set(storage, handlers)
        });
    }
    attachSqlConnectionErrorHandlers({ root, requestContainer: request });
    return got;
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
        const handlers = (await attached({ default: "planetscale" })).get("default")!;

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
        const { request } = await apiAtStart({ default: "planetscale" });

        // Only Postgres's own rules decide for it, and they know no pooler's errors.
        expect(SqlConnectionErrorHandlers.forStorage(request, "aurora-1")).toBe(
            SqlConnectionErrorHandlers.none()
        );
    });

    it("with a PlanetScale default and a Supabase tenant storage, each asks only its own provider's", async () => {
        const got = await attached({
            default: "planetscale",
            "ps-s1": "planetscale",
            "sb-s1": "supabase"
        });
        const providerOf = (storage: string) => {
            const handlers = got.get(storage)!;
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

    it("let a project add its own handler to PlanetScale's abstraction with a plain extension, which only PlanetScale storages ask", async () => {
        const { PlanetScaleConnectionErrorHandler } = await import("~/api/index.js");
        class RetryTooManyConnections implements SqlConnectionErrorHandler.Interface {
            public static handled: unknown[] = [];
            public handle({ error }: SqlConnectionErrorHandler.Context) {
                RetryTooManyConnections.handled.push(error);
                return (error as { code?: string }).code === "53300"
                    ? { action: "retry" as const }
                    : undefined;
            }
        }
        // As a project writes it, and registers it with `<ApiExtension src=...>`.
        const ProjectHandlers = createFeature({
            name: "ProjectConnectionErrorHandlers",
            register(container) {
                container.register(
                    PlanetScaleConnectionErrorHandler.createImplementation({
                        implementation: RetryTooManyConnections,
                        dependencies: []
                    })
                );
            }
        });

        const got = await attached({ default: "planetscale", "sb-s1": "supabase" }, [
            ProjectHandlers
        ]);

        expect(got.get("default")!.size).toBe(2);
        expect(decide(got.get("default")!, TOO_MANY_CONNECTIONS)).toEqual({ action: "retry" });
        expect(RetryTooManyConnections.handled).toEqual([TOO_MANY_CONNECTIONS]);
        // Supabase's connection never asks it.
        expect(decide(got.get("sb-s1")!, TOO_MANY_CONNECTIONS, "sb-s1")).toBeUndefined();
        expect(RetryTooManyConnections.handled).toHaveLength(1);
    });

    it("stop the API when a storage names planetscale but the type isn't registered", () => {
        const root = new Container();
        BuildParamsFeature.register(root);
        root.registerInstance(BuildParam, {
            key: SqlConnectionTypeBuildParam.forStorage("ps-s1").key,
            value: "planetscale"
        });
        root.registerInstance(SqlStorageConnection, {
            storage: "ps-s1",
            useErrorHandlers: () => undefined
        });

        expect(() =>
            attachSqlConnectionErrorHandlers({
                root,
                requestContainer: root.createChildContainer()
            })
        ).toThrow(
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

    const render = async (hostingType: "aws" | "standalone" | "cloudflare") => {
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

    for (const hostingType of ["aws", "standalone", "cloudflare"] as const) {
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

        it(`adds a plain API extension that registers the type and its handler (${hostingType})`, async () => {
            const config = await render(hostingType);

            const extensions = asArray(config["Api/Extension"]).filter(
                (extension: { src: string }) =>
                    path.basename(extension.src) === "PlanetScaleConnectionErrors.js"
            );
            // Every PlanetScale storage renders it; the API imports it once.
            expect(extensions.length).toBeGreaterThan(0);
            for (const extension of extensions) {
                expect(extension).toEqual({
                    src: expect.any(String),
                    exportName: "PlanetScaleConnectionErrors"
                });
            }
        });
    }
});
