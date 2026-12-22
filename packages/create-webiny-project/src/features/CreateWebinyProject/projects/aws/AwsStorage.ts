import type { StorageOps } from "./types.js";

/**
 * The database setup an AWS project is created with (`storageOps`), and what follows from it.
 */
export class AwsStorage {
    private constructor(private readonly ops: StorageOps) {}

    static from(ops: StorageOps): AwsStorage {
        return new AwsStorage(ops);
    }

    /** Whether the API runs on Postgres: Aurora (`pg`), Supabase or PlanetScale. */
    isPostgres(): boolean {
        return this.ops === "pg" || this.isSupabase() || this.isPlanetScale();
    }

    /** Whether the database is the user's own Supabase project, which they set up before deploying. */
    isSupabase(): boolean {
        return this.ops === "supabase";
    }

    /**
     * Whether the database is the user's own PlanetScale Postgres database, which they set up before
     * deploying.
     */
    isPlanetScale(): boolean {
        return this.ops === "planetscale";
    }

    toString(): StorageOps {
        return this.ops;
    }
}
