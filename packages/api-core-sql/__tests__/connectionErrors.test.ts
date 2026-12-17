import { describe, expect, it } from "vitest";
import { Container } from "@webiny/di";
import { createAbstraction } from "@webiny/feature/api";
import { BuildParam } from "@webiny/api-core/features/buildParams/index.js";
import { TenantStorageId } from "@webiny/api-core/features/tenancy/TenantStorages/index.js";
import {
    resolveSqlConnectionErrorHandlers,
    type SqlConnectionErrorHandler,
    SqlConnectionErrorHandlers,
    SqlConnectionType,
    SqlConnectionTypeBuildParam
} from "~/index.js";

/*
 * Two made-up connection types, each with its own handler abstraction, as two providers' packages
 * register them: a connection of one must never ask the other's handlers.
 */
const AlphaHandler = createAbstraction<SqlConnectionErrorHandler.Interface>("Test/AlphaHandler");
const BetaHandler = createAbstraction<SqlConnectionErrorHandler.Interface>("Test/BetaHandler");

const handler = (
    handle: SqlConnectionErrorHandler.Interface["handle"]
): SqlConnectionErrorHandler.Interface => ({ handle });

const CONTEXT: SqlConnectionErrorHandler.Context = {
    error: new Error("lost"),
    operation: "transaction",
    attempt: 0,
    storage: "default"
};

const rootWith = (
    buildParams: Record<string, unknown>,
    types: Array<[string, typeof AlphaHandler]>
) => {
    const container = new Container();
    for (const [key, value] of Object.entries(buildParams)) {
        container.registerInstance(BuildParam, { key, value });
    }
    for (const [name, abstraction] of types) {
        container.registerInstance(SqlConnectionType, {
            name,
            getErrorHandlerAbstraction: () => abstraction
        });
    }
    return container;
};

describe("the connection type build param", () => {
    it("is one per storage, the default storage's under its id", () => {
        expect(SqlConnectionTypeBuildParam.forStorage().key).toBe(
            `SqlConnectionType/${TenantStorageId.DEFAULT.toString()}`
        );
        expect(SqlConnectionTypeBuildParam.forStorage("").key).toBe(
            SqlConnectionTypeBuildParam.forStorage().key
        );
        expect(SqlConnectionTypeBuildParam.forStorage("s1").key).toBe("SqlConnectionType/s1");
        expect(SqlConnectionTypeBuildParam.forStorage("s1").key).toBe(
            `${SqlConnectionTypeBuildParam.PREFIX}s1`
        );
        expect(`${SqlConnectionTypeBuildParam.forStorage("s1")}`).toBe("SqlConnectionType/s1");
    });

    it("reads the type name its storage's param holds, or null when there is none", () => {
        const param = SqlConnectionTypeBuildParam.forStorage("s1");
        const params = [
            { key: "SqlConnectionType/default", value: "alpha" },
            { key: "SqlConnectionType/s1", value: "beta" }
        ];

        expect(param.readTypeName(params)).toBe("beta");
        expect(SqlConnectionTypeBuildParam.forStorage("s2").readTypeName(params)).toBeNull();
        expect(param.readTypeName([])).toBeNull();
    });

    it("throws when its param holds anything but a name", () => {
        const param = SqlConnectionTypeBuildParam.forStorage("s1");
        for (const value of ["", 1, null, { name: "beta" }]) {
            expect(() => param.readTypeName([{ key: param.key, value }])).toThrow(
                /Storage "s1": the build param "SqlConnectionType\/s1" must name a connection type/
            );
        }
    });
});

describe("resolveSqlConnectionErrorHandlers", () => {
    const alphaOne = handler(() => undefined);
    const alphaTwo = handler(() => undefined);
    const beta = handler(() => undefined);

    const root = () => {
        const container = rootWith(
            {
                [SqlConnectionTypeBuildParam.forStorage().key]: "alpha",
                [SqlConnectionTypeBuildParam.forStorage("s1").key]: "beta"
            },
            [
                ["alpha", AlphaHandler],
                ["beta", BetaHandler]
            ]
        );
        container.registerInstance(AlphaHandler, alphaOne);
        container.registerInstance(AlphaHandler, alphaTwo);
        container.registerInstance(BetaHandler, beta);
        return container;
    };

    it("gives a storage's connection only the handlers of the abstraction its type returns", () => {
        expect(resolveSqlConnectionErrorHandlers(root(), "default")).toEqual(
            SqlConnectionErrorHandlers.from([alphaOne, alphaTwo])
        );
        expect(resolveSqlConnectionErrorHandlers(root(), "s1")).toEqual(
            SqlConnectionErrorHandlers.from([beta])
        );
    });

    it("gives a storage with no type no handlers", () => {
        expect(resolveSqlConnectionErrorHandlers(root(), "s2")).toBe(
            SqlConnectionErrorHandlers.none()
        );
        expect(resolveSqlConnectionErrorHandlers(new Container(), "default")).toBe(
            SqlConnectionErrorHandlers.none()
        );
    });

    it("throws on a type name no registered type has, naming the storage and the type", () => {
        const container = rootWith(
            { [SqlConnectionTypeBuildParam.forStorage("s1").key]: "gamma" },
            [["alpha", AlphaHandler]]
        );

        expect(() => resolveSqlConnectionErrorHandlers(container, "s1")).toThrow(
            /Storage "s1" uses the SQL connection type "gamma".*no connection type of that name is registered/
        );
    });

    it("throws when two types share a name", () => {
        const container = rootWith({ [SqlConnectionTypeBuildParam.forStorage().key]: "alpha" }, [
            ["alpha", AlphaHandler],
            ["alpha", BetaHandler]
        ]);

        expect(() => resolveSqlConnectionErrorHandlers(container, "default")).toThrow(
            /"alpha", which is registered 2 times/
        );
    });

    it("throws on a build param that holds no name", () => {
        const container = rootWith(
            { [SqlConnectionTypeBuildParam.forStorage().key]: { name: "alpha" } },
            [["alpha", AlphaHandler]]
        );

        expect(() => resolveSqlConnectionErrorHandlers(container, "default")).toThrow(
            /must name a connection type/
        );
    });
});

describe("SqlConnectionErrorHandlers", () => {
    const retry = handler(() => ({ action: "retry", delayMs: 50 }));
    const fail = handler(() => ({ action: "fail" }));
    const noOpinion = handler(() => undefined);
    const throwing = handler(() => {
        throw new Error("broken handler");
    });

    it("retries when a handler says retry, with its wait", () => {
        expect(SqlConnectionErrorHandlers.from([noOpinion, retry]).decide(CONTEXT)).toEqual({
            action: "retry",
            delayMs: 50
        });
    });

    it("stops when a handler says fail", () => {
        expect(SqlConnectionErrorHandlers.from([fail]).decide(CONTEXT)).toEqual({ action: "fail" });
    });

    it("has no opinion when no handler has one", () => {
        expect(SqlConnectionErrorHandlers.from([noOpinion]).decide(CONTEXT)).toBeUndefined();
        expect(SqlConnectionErrorHandlers.from([]).decide(CONTEXT)).toBeUndefined();
    });

    it("lets fail beat retry, in any order", () => {
        expect(SqlConnectionErrorHandlers.from([retry, fail]).decide(CONTEXT)).toEqual({
            action: "fail"
        });
        expect(SqlConnectionErrorHandlers.from([fail, retry]).decide(CONTEXT)).toEqual({
            action: "fail"
        });
    });

    it("ignores a handler that throws", () => {
        expect(SqlConnectionErrorHandlers.from([throwing, retry]).decide(CONTEXT)).toEqual({
            action: "retry",
            delayMs: 50
        });
        expect(SqlConnectionErrorHandlers.from([throwing]).decide(CONTEXT)).toBeUndefined();
    });

    it("is none when built from no handlers", () => {
        expect(SqlConnectionErrorHandlers.from([])).toBe(SqlConnectionErrorHandlers.none());
        expect(SqlConnectionErrorHandlers.none().size).toBe(0);
        expect(SqlConnectionErrorHandlers.from([retry, fail]).size).toBe(2);
    });

    it("keeps its own copy of the handlers it was built from", () => {
        const list = [noOpinion];
        const handlers = SqlConnectionErrorHandlers.from(list);
        list.push(fail);

        expect(handlers.decide(CONTEXT)).toBeUndefined();
        expect(handlers.includes(noOpinion)).toBe(true);
        expect(handlers.includes(fail)).toBe(false);
    });

    it("tells each handler the error, operation, attempt and storage", () => {
        const seen: SqlConnectionErrorHandler.Context[] = [];
        SqlConnectionErrorHandlers.from([
            handler(context => {
                seen.push(context);
                return undefined;
            })
        ]).decide(CONTEXT);
        expect(seen).toEqual([CONTEXT]);
    });
});
