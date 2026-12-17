/**
 * The Postgres schema a connection's tables live in (`WEBINY_PG_SCHEMA`): a lowercase, unquoted
 * identifier, sent at connect as the session's `search_path` (`options=-c search_path=<schema>`), so
 * every unqualified table name resolves there.
 *
 * A startup setting, not a `SET`: behind a transaction-mode pooler a session `SET` would reach other
 * clients' transactions, while a startup `search_path` is one the pooler keeps per connection
 * (Supavisor, for one, keeps it and drops every other startup setting).
 *
 * Free of `pg` and `knex`, so a project's config can validate a schema name with it
 * (`@webiny/api-storage-pg/PgSchema.js`).
 */
export class PgSchema {
    /** A name a schema may have: a lowercase Postgres identifier, at most 63 characters. */
    public static readonly NAME_PATTERN = /^[a-z_][a-z0-9_]{0,62}$/;

    private constructor(private readonly name: string) {}

    /**
     * The schema a `WEBINY_PG_SCHEMA` value names, or `null` when it's unset or empty (the server's or
     * the role's own `search_path` then applies). Throws on a name that isn't a lowercase identifier.
     */
    public static parse(raw: string | undefined | null): PgSchema | null {
        if (!raw) {
            return null;
        }
        if (!PgSchema.NAME_PATTERN.test(raw)) {
            throw new Error(
                `WEBINY_PG_SCHEMA must be a lowercase Postgres schema name (letters, digits and underscores, not starting with a digit), not "${raw}".`
            );
        }
        return new PgSchema(raw);
    }

    /** The startup option that makes it the session's `search_path`. */
    public toSearchPathOption(): string {
        return `-c search_path=${this.name}`;
    }

    public toString(): string {
        return this.name;
    }
}
