import type { Knex } from "knex";
import { IndexOrderedQuery } from "@webiny/api-core-sql/query/IndexOrderedQuery.js";
import { SqlFragment } from "~/features/search/SqlFragment.js";

/*
 * Deletes a lot of rows in parts, each in a short transaction of its own, so that whoever runs it can
 * stop after any part.
 */
export class BoundedDelete {
    public constructor(
        private readonly db: Knex,
        private readonly limit: number
    ) {}

    /*
     * `rows` selects the `ctid` of the table's rows to delete, in the order of one of its indexes and
     * without a limit. Answers `true` when it deleted as many as it may, so there can be more.
     */
    public deletePart(table: string, rows: SqlFragment): Promise<boolean> {
        return new IndexOrderedQuery(this.db).run(async trx => {
            const result = await trx.raw(
                `DELETE FROM "${table}" WHERE ctid = ANY(ARRAY(${rows.sql} LIMIT ?))`,
                rows.rawBindings(this.limit)
            );
            return result.rowCount === this.limit;
        });
    }
}
