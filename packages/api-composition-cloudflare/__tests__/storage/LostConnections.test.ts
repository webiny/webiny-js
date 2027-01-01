import { EventEmitter } from "node:events";
import { createPgConnection } from "@webiny/api-storage-pg";
import type { Knex } from "knex";
import { afterEach } from "vitest";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { LostConnections } from "~/storage/LostConnections.js";

// Postgres ends the first connection in the middle of a query, and the socket never reports it.
class SilentConnection extends EventEmitter {
    private failed = false;

    constructor(private readonly ended: boolean) {
        super();
    }

    query(query: unknown, callback?: (error: unknown, result?: unknown) => void) {
        const answer = callback ?? (query as { callback?: typeof callback }).callback;
        if (!this.ended) {
            answer?.(null, { rows: [{ ok: 1 }], command: "SELECT" });
            return;
        }
        if (!this.failed) {
            this.failed = true;
            const message = "terminating connection due to administrator command";
            answer?.(Object.assign(new Error(message), { code: "57P01" }));
        }
    }

    end(callback: () => void) {
        callback();
    }
}

describe("LostConnections", () => {
    let knex: Knex;
    let opened: number;

    beforeEach(() => {
        opened = 0;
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
            return new SilentConnection(opened === 1);
        };
        LostConnections.keepOutOfPool(knex);
    });

    afterEach(async () => {
        await knex.destroy();
    });

    it("never uses a connection again that Postgres ended", async () => {
        const { rows } = await knex.raw("select 1 as ok");

        expect(rows).toEqual([{ ok: 1 }]);
        expect(opened).toBe(2);
    });

    it("keeps using a connection that works", async () => {
        await knex.raw("select 1 as ok");
        const before = opened;
        await knex.raw("select 1 as ok");

        expect(opened).toBe(before);
    });
});
