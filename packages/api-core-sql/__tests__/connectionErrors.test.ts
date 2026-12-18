import { describe, expect, it } from "vitest";
import { Container } from "@webiny/di";
import { createAbstraction } from "@webiny/feature/api";
import { BuildParam } from "@webiny/api-core/features/buildParams/index.js";
import { BuildParamsFeature } from "@webiny/api-core/features/buildParams/feature.js";
import { TenantStorageId } from "@webiny/api-core/features/tenancy/TenantStorages/index.js";
import {
    attachSqlConnectionErrorHandlers,
    SqlConnectionErrorHandlersBuildError,
    SqlStorageConnection,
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
    BuildParamsFeature.register(container);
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

    const reader = (params: Record<string, unknown>) => ({
        get: <T,>(key: string) => (key in params ? (params[key] as T) : null)
    });

    it("reads the type name its storage's param holds, or null when there is none", () => {
        const param = SqlConnectionTypeBuildParam.forStorage("s1");
        const params = reader({
            "SqlConnectionType/default": "alpha",
            "SqlConnectionType/s1": "beta"
        });

        expect(param.readTypeName(params)).toBe("beta");
        expect(SqlConnectionTypeBuildParam.forStorage("s2").readTypeName(params)).toBeNull();
        expect(param.readTypeName(reader({}))).toBeNull();
    });

    it("throws when its param holds anything but a name", () => {
        const param = SqlConnectionTypeBuildParam.forStorage("s1");
        for (const value of ["", 1, { name: "beta" }]) {
            expect(() => param.readTypeName(reader({ [param.key]: value }))).toThrow(
                /Storage "s1": the build param "SqlConnectionType\/s1" must name a connection type/
            );
        }
    });
});

describe("SqlConnectionErrorHandlers.forStorage", () => {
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
        expect(SqlConnectionErrorHandlers.forStorage(root(), "default")).toEqual(
            SqlConnectionErrorHandlers.from([alphaOne, alphaTwo])
        );
        expect(SqlConnectionErrorHandlers.forStorage(root(), "s1")).toEqual(
            SqlConnectionErrorHandlers.from([beta])
        );
    });

    it("gives a storage with no type no handlers", () => {
        expect(SqlConnectionErrorHandlers.forStorage(root(), "s2")).toBe(
            SqlConnectionErrorHandlers.none()
        );
        expect(SqlConnectionErrorHandlers.forStorage(rootWith({}, []), "default")).toBe(
            SqlConnectionErrorHandlers.none()
        );
    });

    it("throws on a type name no registered type has, naming the storage and the type", () => {
        const container = rootWith(
            { [SqlConnectionTypeBuildParam.forStorage("s1").key]: "gamma" },
            [["alpha", AlphaHandler]]
        );

        expect(() => SqlConnectionErrorHandlers.forStorage(container, "s1")).toThrow(
            /Storage "s1" uses the SQL connection type "gamma".*no connection type of that name is registered/
        );
    });

    it("throws when two types share a name", () => {
        const container = rootWith({ [SqlConnectionTypeBuildParam.forStorage().key]: "alpha" }, [
            ["alpha", AlphaHandler],
            ["alpha", BetaHandler]
        ]);

        expect(() => SqlConnectionErrorHandlers.forStorage(container, "default")).toThrow(
            /"alpha", which is registered 2 times/
        );
    });

    it("throws on a build param that holds no name", () => {
        const container = rootWith(
            { [SqlConnectionTypeBuildParam.forStorage().key]: { name: "alpha" } },
            [["alpha", AlphaHandler]]
        );

        expect(() => SqlConnectionErrorHandlers.forStorage(container, "default")).toThrow(
            /must name a connection type/
        );
    });
});

describe("attachSqlConnectionErrorHandlers", () => {
    /*
     * The API at start: the root has the build params and the storages' connections; the types and
     * handlers are in a child of it with a request's registration, where extensions register.
     */
    const atStart = (buildParams: Record<string, string>) => {
        const root = new Container();
        BuildParamsFeature.register(root);
        for (const [key, value] of Object.entries(buildParams)) {
            root.registerInstance(BuildParam, { key, value });
        }
        const got = new Map<string, SqlConnectionErrorHandlers[]>();
        const connect = (storage: string) => {
            const connection: SqlStorageConnection.Interface = {
                storage,
                useErrorHandlers: handlers => {
                    got.set(storage, [...(got.get(storage) ?? []), handlers]);
                }
            };
            root.registerInstance(SqlStorageConnection, connection);
        };
        const request = root.createChildContainer();
        request.registerInstance(SqlConnectionType, {
            name: "alpha",
            getErrorHandlerAbstraction: () => AlphaHandler
        });
        request.registerInstance(SqlConnectionType, {
            name: "beta",
            getErrorHandlerAbstraction: () => BetaHandler
        });
        return { root, request, connect, got };
    };

    it("gives each storage's connection in the root the handlers its type has in the request container", () => {
        const { root, request, connect, got } = atStart({
            [SqlConnectionTypeBuildParam.forStorage().key]: "alpha",
            [SqlConnectionTypeBuildParam.forStorage("s1").key]: "beta"
        });
        const alpha = handler(() => undefined);
        const beta = handler(() => undefined);
        request.registerInstance(AlphaHandler, alpha);
        request.registerInstance(BetaHandler, beta);
        connect("default");
        connect("s1");
        connect("s2");

        attachSqlConnectionErrorHandlers({ root, requestContainer: request });

        expect(got.get("default")).toEqual([SqlConnectionErrorHandlers.from([alpha])]);
        expect(got.get("s1")).toEqual([SqlConnectionErrorHandlers.from([beta])]);
        expect(got.get("s2")).toEqual([SqlConnectionErrorHandlers.none()]);
        // The handlers stay in the request container: the root gets none.
        expect(root.resolveAll(AlphaHandler)).toEqual([]);
    });

    it("skips connections that have theirs when it runs again, and attaches the ones registered since", () => {
        const { root, request, connect, got } = atStart({
            [SqlConnectionTypeBuildParam.forStorage().key]: "alpha"
        });
        request.registerInstance(
            AlphaHandler,
            handler(() => undefined)
        );
        connect("default");
        attachSqlConnectionErrorHandlers({ root, requestContainer: request });
        connect("s1");

        attachSqlConnectionErrorHandlers({ root, requestContainer: request });

        expect(got.get("default")).toHaveLength(1);
        expect(got.get("s1")).toEqual([SqlConnectionErrorHandlers.none()]);
    });

    it("stops the start on a type no extension registered, naming the storage and the type", () => {
        const { root, request, connect } = atStart({
            [SqlConnectionTypeBuildParam.forStorage("s1").key]: "gamma"
        });
        connect("s1");

        let error: Error | undefined;
        try {
            attachSqlConnectionErrorHandlers({ root, requestContainer: request });
        } catch (thrown) {
            error = thrown as Error;
        }

        expect(error?.message).toMatch(
            /^Storage "s1" uses the SQL connection type "gamma" \(build param "SqlConnectionType\/s1"\), but no connection type of that name is registered\. The API extension that adds the storage registers it/
        );
        expect(error?.message).not.toMatch(/root/i);
    });

    it("says a request's registration failed first, when it did", () => {
        const { root, request, connect } = atStart({
            [SqlConnectionTypeBuildParam.forStorage("s1").key]: "gamma"
        });
        connect("s1");

        expect(() =>
            attachSqlConnectionErrorHandlers({
                root,
                requestContainer: request,
                registrationError: new Error("a module failed to register")
            })
        ).toThrow(
            /no connection type of that name is registered.*Registering a request's services failed before, at start, which may be why: a module failed to register/
        );
    });

    it("stops the start when a handler can't be built without a tenant or an identity", () => {
        const { root, request, connect } = atStart({
            [SqlConnectionTypeBuildParam.forStorage().key]: "alpha"
        });
        // What only a tenant scope or an authenticated request has.
        interface ICurrentIdentity {
            id: string;
        }
        const CurrentIdentity = createAbstraction<ICurrentIdentity>("Test/CurrentIdentity");
        class NeedsIdentity implements SqlConnectionErrorHandler.Interface {
            public constructor(private readonly identity: ICurrentIdentity) {}
            public handle(): SqlConnectionErrorHandler.Decision | undefined {
                // Decides by who is signed in: only a request has that.
                return this.identity.id === "admin" ? { action: "retry" } : undefined;
            }
        }
        request.register(
            AlphaHandler.createImplementation({
                implementation: NeedsIdentity,
                dependencies: [CurrentIdentity]
            })
        );
        connect("default");

        let error: Error | undefined;
        try {
            attachSqlConnectionErrorHandlers({ root, requestContainer: request });
        } catch (thrown) {
            error = thrown as Error;
        }

        expect(error).toBeInstanceOf(SqlConnectionErrorHandlersBuildError);
        expect(error?.message).toContain(
            `Could not build the error handlers of storage "default"'s SQL connection type "alpha".`
        );
        expect(error?.message).toContain("a handler may depend only on root services");
        expect(error?.message).toContain("Test/CurrentIdentity");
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
