import { SqlConnectionErrorHandlers } from "@webiny/api-core-sql";
import type { SqlConnectionErrorHandler } from "@webiny/api-core-sql";
import knexLib from "knex";
import type { Knex } from "knex";
import { beforeEach } from "vitest";
import { describe } from "vitest";
import { expect } from "vitest";
import { it } from "vitest";
import { vi } from "vitest";
import { PgConnectionErrors } from "~/index.js";
import { setPgConnectionErrorHandlers } from "~/index.js";

const ENDED_BY_POSTGRES = { code: "57P01", message: "terminating connection" };
const ENDED_BY_POOLER = { code: "08P01", message: "acme pooler: server link lost" };

describe("PgConnectionErrors", () => {
    let knex: Knex;
    let errors: PgConnectionErrors;

    const handleErrors = (handle: SqlConnectionErrorHandler.Interface["handle"]) => {
        const handlers = SqlConnectionErrorHandlers.from([{ handle }]);
        setPgConnectionErrorHandlers(knex, { storage: "reports", handlers });
    };

    beforeEach(() => {
        knex = knexLib({ client: "pg" });
        errors = PgConnectionErrors.of(knex);
    });

    it("leaves the decision to Postgres's rules while the connection has no handlers", () => {
        expect(errors.decide(ENDED_BY_POSTGRES, "query", 0)).toEqual({ action: "retry" });
        expect(errors.decide(ENDED_BY_POOLER, "query", 0)).toBeUndefined();
        expect(errors.isLost(ENDED_BY_POSTGRES, "query")).toBe(true);
        expect(errors.isLost(ENDED_BY_POOLER, "query")).toBe(false);
    });

    it("asks the handlers the connection got later", () => {
        const handle = vi.fn(() => ({ action: "retry" as const, delayMs: 5 }));
        handleErrors(handle);

        expect(errors.decide(ENDED_BY_POOLER, "transaction", 2)).toEqual({
            action: "retry",
            delayMs: 5
        });
        expect(handle).toHaveBeenCalledWith({
            error: ENDED_BY_POOLER,
            operation: "transaction",
            attempt: 2,
            storage: "reports"
        });
        expect(errors.isLost(ENDED_BY_POOLER, "transaction")).toBe(true);
    });

    it("counts a connection Postgres ended as lost, even if a handler won't retry", () => {
        handleErrors(() => ({ action: "fail" }));

        expect(errors.decide(ENDED_BY_POSTGRES, "query", 0)).toEqual({ action: "fail" });
        expect(errors.isLost(ENDED_BY_POSTGRES, "query")).toBe(true);
    });
});
