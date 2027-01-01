import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/feature/api";
import { Result } from "@webiny/feature/api";
import { StorageVisitResult } from "@webiny/api-core/domain/tenancy/StorageVisitResult.js";
import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import type { TaskHandler } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { TaskService } from "@webiny/api-core/features/task/TaskService/index.js";
import type { TenantScope } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import { TenantMovePreparation } from "@webiny/api-core/features/tenancy/TenantMovePreparation/index.js";
import { TenantStorageId } from "@webiny/api-core/features/tenancy/TenantStorages/TenantStorageId.js";
import { TenantStorages } from "@webiny/api-core/features/tenancy/TenantStorages/index.js";
import { TenantStorageVisitor } from "@webiny/api-core/features/tenancy/TenantStorageVisitor/index.js";
import { AdminUsersRepository } from "@webiny/api-core/features/users/shared/abstractions.js";
import type { Tenant } from "@webiny/api-core/types/tenancy.js";
import { LoginDirectory } from "~/api/features/LoginDirectory/index.js";
import { LoginEmailsRepository } from "~/api/features/LoginDirectory/index.js";
import { CredentialsRepository } from "~/api/repositories/CredentialsRepository.js";
import { GetCredentialByEmailStorageOperation } from "~/api/storage/credentials/index.js";
import { ListTenantLoginsStorageOperation } from "~/api/storage/credentials/index.js";
import { registerInMemoryLoginDirectory } from "./helpers/inMemoryLoginDirectory.js";

const PAGE_OF_TEST = 2;
const NOT_REACHED = "SelfHostedAuth/Credentials/PersistenceError";

const loginsOf = (tenant: string, names: string[]): ListTenantLoginsStorageOperation.Login[] => {
    return names.map(name => ({ userId: name, email: `${name}@example.com`, tenant }));
};

/* Root's storage has a tenant "main", storage "extra" has a tenant "side", and "empty" has none. */
describe("the existing logins of several storages", () => {
    let logins: Record<string, ListTenantLoginsStorageOperation.Login[]>;
    /* `<storage>:<after>` of every page that was read. */
    let pages: string[];
    /* `<storage>:<email>` of every login that was looked up by itself. */
    let lookups: string[];
    let brokenPage: string | undefined;
    /* This user's login is deleted right after its page was read. */
    let deletedAfterPage: string | undefined;
    let downStorage: string | undefined;
    let unplaced: Error[];
    let storages: { id: string; isDefault: boolean }[];
    let map: ReturnType<typeof registerInMemoryLoginDirectory>["map"];
    let directory: LoginDirectory.Interface;
    let emails: LoginEmailsRepository.Interface;
    let container: Container;
    let trigger: ReturnType<typeof vi.fn>;

    const listLogins = (storage: string): ListTenantLoginsStorageOperation.Interface => ({
        execute: async ({ after }) => {
            pages.push(`${storage}:${after}`);
            if (brokenPage === `${storage}:${after}`) {
                throw new Error("The storage is down.");
            }
            const start = logins[storage].findIndex(({ userId }) => userId === after) + 1;
            const page = logins[storage].slice(start, start + PAGE_OF_TEST);
            const isLast = start + PAGE_OF_TEST >= logins[storage].length;
            if (page.some(({ userId }) => userId === deletedAfterPage)) {
                logins[storage] = logins[storage].filter(
                    login => login.userId !== deletedAfterPage
                );
            }
            return { logins: page, next: isLast ? null : page[page.length - 1].userId };
        }
    });

    const scopeOf = (storage: string) => {
        const services = new Map<unknown, unknown>([
            [
                CredentialsRepository,
                {
                    getByEmail: async ({ email }: { email: string }) => {
                        lookups.push(`${storage}:${email}`);
                        const login = logins[storage].find(login => login.email === email);
                        return Result.ok(login ?? null);
                    }
                }
            ],
            [
                AdminUsersRepository,
                {
                    getUserAcrossTenants: async ({ id }: { id: string }) => {
                        return Result.ok(logins[storage].filter(({ userId }) => userId === id));
                    }
                }
            ]
        ]);
        return {
            storage,
            resolve: (abstraction: Parameters<Container["resolve"]>[0]) => {
                return services.get(abstraction) ?? container.resolve(abstraction);
            },
            resolveAll: (abstraction: unknown) => {
                return abstraction === ListTenantLoginsStorageOperation
                    ? [listLogins(storage)]
                    : [GetCredentialByEmailStorageOperation];
            }
        } as unknown as TenantScope.Interface;
    };

    beforeEach(() => {
        logins = {
            root: loginsOf("main", ["ann", "bob", "cid", "dan", "eve"]),
            extra: loginsOf("side", ["fay", "gus"])
        };
        pages = [];
        lookups = [];
        brokenPage = undefined;
        deletedAfterPage = undefined;
        downStorage = undefined;
        unplaced = [];
        storages = [
            { id: "root", isDefault: true },
            { id: "extra", isDefault: false },
            { id: "empty", isDefault: false }
        ];
        container = new Container();
        map = registerInMemoryLoginDirectory(container, { credentials: [] }).map;
        trigger = vi.fn(async () => Result.ok({ id: "task" }));
        container.registerInstance(TaskService, { trigger } as unknown as TaskService.Interface);
        container.registerInstance(TenantStorages, {
            list: () => storages,
            forTenant: ({ settings }) => TenantStorageId.from(settings.storage)
        } as TenantStorages.Interface);
        container.registerInstance(TenantStorageVisitor, {
            visit: async (cb, { filter = () => true } = {}) => {
                const results = new Map();
                const failures = new Map<string, Error>();
                for (const storage of ["root", "extra"].filter(filter)) {
                    try {
                        if (storage === downStorage) {
                            throw new Error("The storage is down.");
                        }
                        results.set(storage, await cb(scopeOf(storage), []));
                    } catch (error) {
                        failures.set(storage, error as Error);
                    }
                }
                const storageIds = ["root", "extra", "empty"].filter(filter);
                return Result.ok(
                    StorageVisitResult.create({ storageIds, results, failures, unplaced })
                );
            }
        });
        directory = container.resolve(LoginDirectory);
        emails = container.resolve(LoginEmailsRepository);
    });

    /* One run of the task, which is out of time after `maxPages`. */
    const runTask = async (maxPages = Infinity): Promise<string> => {
        const definition = container.resolve(TaskDefinition);
        const handler = container.resolveImplementation(definition.handler);
        const pagesBefore = pages.length;
        const controller = {
            runtime: {
                isAborted: () => false,
                isCloseToTimeout: () => pages.length - pagesBefore >= maxPages
            },
            response: {
                done: () => "done",
                continue: () => "continue",
                error: ({ code }: { code: string }) => code
            }
        };
        const params = { input: {}, controller, definition } as unknown as TaskHandler.RunParams;
        return (await handler.run(params)) as unknown as string;
    };
    const tenantOf = async (email: string) => (await emails.getTenantId(email)).value;

    describe("the task that adds all of them", () => {
        it("adds every storage's logins, the default storage's first, and only once", async () => {
            expect(await runTask()).toBe("done");

            expect(pages).toEqual(["root:null", "root:bob", "root:dan", "extra:null"]);
            expect(await tenantOf("eve@example.com")).toBe("main");
            expect(await tenantOf("gus@example.com")).toBe("side");
            expect(await runTask()).toBe("done");
            expect(pages).toHaveLength(4);
        });

        it("continues in another run when it's out of time", async () => {
            const runs: string[] = [];
            while (runs.at(-1) !== "done") {
                runs.push(await runTask(1));
            }

            expect(runs).toEqual(["continue", "continue", "continue", "done"]);
            expect(pages).toEqual(["root:null", "root:bob", "root:dan", "extra:null"]);
        });

        it("continues after the last page that was added when a storage was down", async () => {
            brokenPage = "root:dan";
            expect(await runTask()).toBe(NOT_REACHED);
            expect(await tenantOf("dan@example.com")).toBe("main");

            brokenPage = "extra:null";
            pages = [];
            expect(await runTask()).toBe(NOT_REACHED);
            expect(pages).toEqual(["root:dan", "extra:null"]);

            // The default storage is finished.
            brokenPage = undefined;
            pages = [];
            expect(await runTask()).toBe("done");
            expect(pages).toEqual(["extra:null"]);
        });

        it("gives no email to another storage before the default one is finished", async () => {
            logins.extra.push({ userId: "eve-too", email: "eve@example.com", tenant: "side" });
            brokenPage = "root:dan";
            await runTask();
            expect(await tenantOf("eve@example.com")).toBeNull();
            expect(pages).not.toContain("extra:null");

            brokenPage = undefined;
            await runTask();
            expect(await tenantOf("eve@example.com")).toBe("main");
        });

        it("leaves the email free of a user who is deleted after their page was read", async () => {
            deletedAfterPage = "ann";

            expect(await runTask()).toBe("done");

            expect(await tenantOf("ann@example.com")).toBeNull();
            expect(await tenantOf("bob@example.com")).toBe("main");
            expect((await directory.reserve("ann@example.com")).isOk()).toBe(true);
        });

        it("isn't kept from finishing by a tenant without a storage", async () => {
            unplaced = [new Error("The record of a tenant names no storage.")];

            expect(await runTask()).toBe("done");

            pages = [];
            await runTask();
            expect(pages).toEqual([]);
        });

        it("doesn't write the logins again that are in the map already", async () => {
            await runTask();
            for (const key of [...map.keys()].filter(key => key.includes("indexedStorages"))) {
                map.delete(key);
            }
            const claim = vi.spyOn(emails, "claim");

            await runTask();

            expect(pages).toHaveLength(8);
            expect(claim).not.toHaveBeenCalled();
        });
    });

    describe("a tenant that is about to move", () => {
        const prepare = async (storage: string) => {
            const preparation = container.resolve(TenantMovePreparation);
            const tenant = { id: "side", settings: { storage } } as unknown as Tenant;
            const places: (string | null)[] = [];
            let after: string | null = null;
            do {
                const part = await preparation.prepare({ tenant, after });
                if (part.isFail()) {
                    return part.error.code;
                }
                after = part.value.next;
                places.push(after);
            } while (after !== null);
            return places.length;
        };

        it("has its storage's logins added first, one page at a time", async () => {
            expect(await prepare("extra")).toBe(4);

            expect(pages).toEqual(["root:null", "root:bob", "root:dan", "extra:null"]);
            expect(await tenantOf("gus@example.com")).toBe("side");
            pages = [];
            expect(await prepare("extra")).toBe(1);
            expect(pages).toEqual([]);
        });

        it("doesn't need a storage that it doesn't move away from", async () => {
            downStorage = "extra";

            expect(await prepare("root")).toBe(3);
            expect(await prepare("extra")).toBe(NOT_REACHED);
        });
    });

    describe("a sign-in before all of them are added", () => {
        it("looks up only its own email, and starts the task once for everybody", async () => {
            await Promise.all([
                directory.find("fay@example.com"),
                directory.find("ann@example.com"),
                directory.find("stranger@example.com")
            ]);

            expect(await tenantOf("fay@example.com")).toBe("side");
            expect(await tenantOf("ann@example.com")).toBe("main");
            expect(await tenantOf("bob@example.com")).toBeNull();
            expect(pages).toEqual([]);
            expect(trigger).toHaveBeenCalledTimes(1);
        });

        it("asks no storage and starts no task once all of them were added", async () => {
            await runTask();
            lookups = [];

            expect((await directory.find("stranger@example.com")).value).toBeNull();

            expect(lookups).toEqual([]);
            expect(trigger).not.toHaveBeenCalled();
        });

        it("keeps an email that two storages have for the default one", async () => {
            logins.extra.push({ userId: "eve-too", email: "eve@example.com", tenant: "side" });

            await directory.find("eve@example.com");
            expect(await tenantOf("eve@example.com")).toBe("main");

            logins.extra.push({ userId: "ann-too", email: "ann@example.com", tenant: "side" });
            downStorage = "root";
            expect((await directory.find("ann@example.com")).error?.code).toBe(NOT_REACHED);
            expect(await tenantOf("ann@example.com")).toBeNull();
        });

        it("doesn't call an email unknown while a storage that can have it is down", async () => {
            downStorage = "extra";

            await directory.find("ann@example.com");
            expect(await tenantOf("ann@example.com")).toBe("main");
            expect((await directory.find("fay@example.com")).error?.code).toBe(NOT_REACHED);
            expect((await directory.reserve("new@example.com")).error?.code).toBe(NOT_REACHED);
        });

        it("isn't refused when the task can't be started", async () => {
            trigger.mockRejectedValue(new Error("No tasks today."));

            expect((await directory.reserve("new@example.com")).isOk()).toBe(true);
            expect((await directory.reserve("ann@example.com")).error?.code).toBe(
                "SelfHostedAuth/Account/AlreadyExists"
            );
        });

        it("starts the task again a while after a run that failed", async () => {
            vi.useFakeTimers({ toFake: ["Date"] });
            await directory.find("stranger@example.com");
            await directory.find("stranger@example.com");
            expect(trigger).toHaveBeenCalledTimes(1);

            vi.setSystemTime(Date.now() + 60 * 60_000);
            await directory.find("stranger@example.com");
            vi.useRealTimers();

            expect(trigger).toHaveBeenCalledTimes(2);
        });
    });

    it("starts no task in a new system, where no storage has a tenant yet", async () => {
        storages = [{ id: "empty", isDefault: true }];

        const reserved = await directory.reserve("admin@example.com");

        expect(reserved.isOk()).toBe(true);
        expect(trigger).not.toHaveBeenCalled();
    });
});
