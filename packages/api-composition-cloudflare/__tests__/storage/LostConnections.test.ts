import { EventEmitter } from "node:events";
import { SqlConnectionErrorHandlers } from "@webiny/api-core-sql";
import type { SqlConnectionErrorHandler } from "@webiny/api-core-sql";
import { createPgConnection } from "@webiny/api-storage-pg";
import { setPgConnectionErrorHandlers } from "@webiny/api-storage-pg";
import type { Knex } from "knex";
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { LostConnections } from "~/storage/LostConnections.js";

const ENDED_BY_POSTGRES = {
    code: "57P01",
    message: "terminating connection due to administrator command"
};
const ENDED_BY_POOLER = { code: "08P01", message: "server conn crashed?" };
const STATEMENT_ERROR = { code: "42P01", message: 'relation "missing" does not exist' };

// What a transaction reads about itself before its COMMIT, and its outcome afterwards.
const COMMITTED = { xid: "7", pid: 1, status: "committed" };

/*
 * The first connection fails in the middle of a query: its first one, or the first `failsOn`. If
 * that ended it, the socket never says so.
 */
class SilentConnection extends EventEmitter {
    private failed = false;

    constructor(
        private readonly failure: { code: string; message: string } | null,
        private readonly failsOn: string | null
    ) {
        super();
    }

    query(query: { text: string }, answer?: (error: unknown, result?: unknown) => void) {
        const isReached = this.failed || !this.failsOn || query.text === this.failsOn;
        if (!this.failure || !isReached) {
            answer?.(null, { rows: [{ ok: 1, ...COMMITTED }], command: "SELECT" });
            return;
        }
        if (!this.failed) {
            this.failed = true;
            const { code, message } = this.failure;
            answer?.(Object.assign(new Error(message), { code }));
        }
    }

    end(callback: () => void) {
        callback();
    }
}

describe("LostConnections", () => {
    let knex: Knex;
    let opened: number;
    let failure: typeof ENDED_BY_POSTGRES;
    let failsOn: string | null;

    const handleErrors = (handle: SqlConnectionErrorHandler.Interface["handle"]) => {
        const handlers = SqlConnectionErrorHandlers.from([{ handle }]);
        setPgConnectionErrorHandlers(knex, { storage: "default", handlers });
    };

    beforeEach(() => {
        opened = 0;
        failure = ENDED_BY_POSTGRES;
        failsOn = null;
        knex = createPgConnection({
            env: {
                WEBINY_PG_HOST: "db",
                WEBINY_PG_PORT: "5432",
                WEBINY_PG_USER: "user",
                WEBINY_PG_PASSWORD: "password",
                WEBINY_PG_DATABASE: "db"
            }
        });
        knex.client.acquireRawConnection = async () => {
            opened++;
            return new SilentConnection(opened === 1 ? failure : null, failsOn);
        };
        LostConnections.keepOutOfPool(knex);
    });

    afterEach(async () => {
        await knex.destroy();
    });

    it("never uses a connection again that Postgres ended", async () => {
        const { rows } = await knex.raw("select 1 as ok");

        expect(rows).toMatchObject([{ ok: 1 }]);
        expect(opened).toBe(2);
    });

    it("never uses a connection again that its connection type's handlers call lost", async () => {
        failure = ENDED_BY_POOLER;
        const handle = vi.fn(() => ({ action: "retry" as const, delayMs: 1 }));
        handleErrors(handle);
        const { rows } = await knex.raw("select 1 as ok");

        expect(rows).toMatchObject([{ ok: 1 }]);
        expect(opened).toBe(2);
        expect(handle).toHaveBeenCalledWith(
            expect.objectContaining({
                error: expect.objectContaining({ code: "08P01" }),
                operation: "query",
                storage: "default"
            })
        );
    });

    it("never uses a connection again that Postgres ended, even if a handler won't retry", async () => {
        handleErrors(() => ({ action: "fail" }));
        await expect(knex.raw("select 1 as ok")).rejects.toMatchObject({ code: "57P01" });
        const { rows } = await knex.raw("select 1 as ok");

        expect(rows).toMatchObject([{ ok: 1 }]);
        expect(opened).toBe(2);
    });

    it.each(["BEGIN;", "COMMIT;"])(
        "never uses a connection again that a pooler gave up on at %s",
        async statement => {
            failure = ENDED_BY_POOLER;
            failsOn = statement;
            const handle = vi.fn(() => ({ action: "retry" as const, delayMs: 1 }));
            handleErrors(handle);
            const result = await knex.transaction(async trx => {
                await trx.raw("update settings set ok = 1");
                return "saved";
            });

            expect(result).toBe("saved");
            expect(opened).toBe(2);
            expect(handle).toHaveBeenCalledWith(
                expect.objectContaining({ operation: "transaction", storage: "default" })
            );
        }
    );

    it("keeps a connection after an error that is about the statement", async () => {
        failure = STATEMENT_ERROR;
        handleErrors(() => undefined);
        await expect(knex.raw("select 1 from missing")).rejects.toThrow("does not exist");
        const connection = await knex.client.acquireConnection();
        await knex.client.releaseConnection(connection);

        expect(opened).toBe(1);
    });

    it("keeps using a connection that works", async () => {
        await knex.raw("select 1 as ok");
        const before = opened;
        await knex.raw("select 1 as ok");

        expect(opened).toBe(before);
    });
});
