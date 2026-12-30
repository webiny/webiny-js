import { SupabaseConnectionErrorHandler } from "./abstractions.js";

/*
 * Supavisor, Supabase's connection pooler, refuses a client beyond its client limit at connect, with
 * `XX000` (internal_error, too broad to retry on its own) and this message. Slots free up as other
 * clients leave, so a later connect can get in.
 */
const CLIENT_LIMIT = /\(EMAXCONN\) max client connections reached/i;

const CLIENT_LIMIT_LOG = {
    retrying:
        "Supabase's connection pooler (Supavisor) refused a connection: its client limit is reached.",
    gaveUp:
        "Supabase's connection pooler (Supavisor) kept refusing connections: its client limit is reached. " +
        "Every API process or Lambda environment holds its own pooler clients; lower the pool size or the concurrency, or raise the pooler's client limit."
};

/**
 * Supavisor's client limit (`EMAXCONN`) on a Supabase connection: retried like a lost connection,
 * and logged as what it is, so it isn't mistaken for a database error. Anything else is left to
 * Postgres's own rules.
 */
class SupavisorConnectionErrorHandlerImpl implements SupabaseConnectionErrorHandler.Interface {
    public handle(
        context: SupabaseConnectionErrorHandler.Context
    ): SupabaseConnectionErrorHandler.Decision | undefined {
        const { error } = context;
        if (!error || typeof error !== "object") {
            return undefined;
        }
        const { message } = error as { message?: unknown };
        if (typeof message === "string" && CLIENT_LIMIT.test(message)) {
            return { action: "retry", log: CLIENT_LIMIT_LOG };
        }
        return undefined;
    }
}

export const SupavisorConnectionErrorHandler = SupabaseConnectionErrorHandler.createImplementation({
    implementation: SupavisorConnectionErrorHandlerImpl,
    dependencies: []
});
