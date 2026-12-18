import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { Container } from "@webiny/di";
import { Result } from "@webiny/feature/api";
import { TaskDefinition } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { TaskResultStatus } from "@webiny/api-core/features/task/TaskDefinition/index.js";
import { ListTenantsUseCase } from "@webiny/api-core/features/tenancy/ListTenants/index.js";
import { TenantScopes } from "@webiny/api-core/features/tenancy/TenantScopes/index.js";
import { FilePersistenceError } from "~/domain/file/errors.js";
import { FileContentsStorage } from "~/features/file/FileContentsStorage/index.js";
import { FolderPrefix } from "~/domain/file/FolderPrefix.js";
import { DeleteTemporaryUploadsTaskDefinition } from "~/features/userUpload/DeleteTemporaryUploads/DeleteTemporaryUploadsTask.js";
import { DELETE_TEMPORARY_UPLOADS_TASK_ID } from "~/features/userUpload/DeleteTemporaryUploads/index.js";
import type { DeleteTemporaryUploadsInput } from "~/features/userUpload/DeleteTemporaryUploads/index.js";

const TODAY = "2026-12-10";

/**
 * Two tenants' files in memory, keyed by `<tenant>:<key>`, and a fake `TenantScopes` whose scope
 * resolves storage that only reaches its own tenant's files.
 */
const createSetup = (tenantIds: string[]) => {
    const keys = new Set<string>();
    const failingPrefixes = new Set<string>();
    const enteredTenants: string[] = [];

    const storageFor = (tenantId: string): FileContentsStorage.Interface => ({
        put: async () => Result.ok(),
        delete: async () => Result.ok(),
        stat: async () => Result.ok(null),
        read: async () => Result.ok(null),
        async deletePrefix(prefix: FolderPrefix) {
            const folder = prefix.toString();
            if (failingPrefixes.has(folder)) {
                const error = new Error("S3 is down");
                const persistenceError = new FilePersistenceError(error);
                return Result.fail(persistenceError);
            }
            for (const key of keys) {
                if (key.startsWith(`${tenantId}:${folder}`)) {
                    keys.delete(key);
                }
            }
            return Result.ok();
        }
    });

    const tenantScopes = {
        async withTenant(tenant: { id: string }, cb: (scope: unknown) => Promise<unknown>) {
            enteredTenants.push(tenant.id);
            return cb({ resolve: () => storageFor(tenant.id) });
        }
    };

    const container = new Container();
    container.registerInstance(TenantScopes, tenantScopes as unknown as TenantScopes.Interface);
    container.registerInstance(ListTenantsUseCase, {
        execute: async () => Result.ok(tenantIds.map(id => ({ id })))
    } as unknown as ListTenantsUseCase.Interface);
    container.register(DeleteTemporaryUploadsTaskDefinition);

    const run = async (
        input: DeleteTemporaryUploadsInput = {},
        options: { timeoutAfterTenants?: number } = {}
    ) => {
        const definition = container
            .resolveAll(TaskDefinition)
            .find(candidate => candidate.id === DELETE_TEMPORARY_UPLOADS_TASK_ID);
        if (!definition) {
            throw new Error("The task isn't registered.");
        }
        const handler = container.resolveImplementation(definition.handler);
        const errors: string[] = [];
        const controller = {
            runtime: {
                isAborted: () => false,
                isCloseToTimeout: () =>
                    options.timeoutAfterTenants !== undefined &&
                    enteredTenants.length >= options.timeoutAfterTenants
            },
            logger: {
                error: async (params: { message: string }) => {
                    errors.push(params.message);
                }
            },
            response: {
                done: () => ({ status: TaskResultStatus.DONE }),
                continue: (next: DeleteTemporaryUploadsInput) => ({
                    status: TaskResultStatus.CONTINUE,
                    input: next
                }),
                error: (error: unknown) => ({ status: TaskResultStatus.ERROR, error }),
                aborted: () => ({ status: TaskResultStatus.ABORTED })
            }
        };
        const result: any = await handler.run({ input, definition, controller } as never);
        return { result, errors };
    };

    return { keys, failingPrefixes, enteredTenants, run };
};

describe("Delete temporary uploads task", () => {
    beforeEach(() => {
        vi.useFakeTimers();
        vi.setSystemTime(new Date(`${TODAY}T01:30:00.000Z`));
    });

    afterEach(() => {
        vi.useRealTimers();
    });

    it("keeps the temporary files of the last 7 days and deletes older ones, in every tenant", async () => {
        const setup = createSetup(["root", "acme"]);
        for (const tenant of ["root", "acme"]) {
            setup.keys.add(`${tenant}:tmp/2026-12-10/owner/id1/today.txt`);
            setup.keys.add(`${tenant}:tmp/2026-12-03/owner/id2/seven-days-ago.txt`);
            setup.keys.add(`${tenant}:tmp/2026-12-02/owner/id3/eight-days-ago.txt`);
            setup.keys.add(`${tenant}:tmp/2026-11-12/owner/id4/four-weeks-ago.txt`);
            setup.keys.add(`${tenant}:uploads/owner/avatar/id5/me.png`);
            setup.keys.add(`${tenant}:abc123/report.pdf`);
        }

        const { result, errors } = await setup.run();

        expect(result.status).toBe(TaskResultStatus.DONE);
        expect(errors).toEqual([]);
        expect([...setup.keys].sort()).toEqual([
            "acme:abc123/report.pdf",
            "acme:tmp/2026-12-03/owner/id2/seven-days-ago.txt",
            "acme:tmp/2026-12-10/owner/id1/today.txt",
            "acme:uploads/owner/avatar/id5/me.png",
            "root:abc123/report.pdf",
            "root:tmp/2026-12-03/owner/id2/seven-days-ago.txt",
            "root:tmp/2026-12-10/owner/id1/today.txt",
            "root:uploads/owner/avatar/id5/me.png"
        ]);
    });

    it("continues with the tenants it has not reached when time runs out", async () => {
        const setup = createSetup(["root", "acme", "globex"]);
        setup.keys.add("globex:tmp/2026-12-01/owner/id1/old.txt");

        const first = await setup.run({}, { timeoutAfterTenants: 2 });

        expect(first.result.status).toBe(TaskResultStatus.CONTINUE);
        expect(first.result.input).toEqual({ executedTenantIds: ["root", "acme"] });
        expect(setup.keys.size).toBe(1);

        const second = await setup.run(first.result.input);

        expect(second.result.status).toBe(TaskResultStatus.DONE);
        expect(setup.enteredTenants).toEqual(["root", "acme", "globex"]);
        expect(setup.keys.size).toBe(0);
    });

    it("logs a folder it could not delete and goes on with the others", async () => {
        const setup = createSetup(["root"]);
        setup.failingPrefixes.add("tmp/2026-12-01/");
        setup.keys.add("root:tmp/2026-12-01/owner/id1/stuck.txt");
        setup.keys.add("root:tmp/2026-11-30/owner/id2/old.txt");

        const { result, errors } = await setup.run();

        expect(result.status).toBe(TaskResultStatus.DONE);
        expect(errors).toEqual([`Could not delete "tmp/2026-12-01/" of tenant "root".`]);
        expect([...setup.keys]).toEqual(["root:tmp/2026-12-01/owner/id1/stuck.txt"]);
    });
});

describe("FolderPrefix", () => {
    it.each(["tmp/", "tmp/2026-12-01/", "uploads/owner/avatar/"])("accepts %s", prefix => {
        expect(FolderPrefix.from(prefix).toString()).toBe(prefix);
    });

    it.each(["", "/", "tmp", "/tmp/", "tmp//", "../tmp/", "tmp/../", "./tmp/"])(
        "refuses %j",
        prefix => {
            expect(() => FolderPrefix.from(prefix)).toThrow("Not a folder prefix");
        }
    );
});
