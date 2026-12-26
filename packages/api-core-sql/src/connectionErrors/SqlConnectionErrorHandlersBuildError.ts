/**
 * A connection type's error handlers could not be built. They are built once, at start, in a
 * container that has a request's services but no tenant and no identity, so a handler may depend
 * only on services that need neither.
 */
export class SqlConnectionErrorHandlersBuildError extends Error {
    public constructor(storage: string, typeName: string, cause: unknown) {
        const reason = cause instanceof Error ? cause.message : String(cause);
        super(
            [
                `Could not build the error handlers of storage "${storage}"'s SQL connection type "${typeName}".`,
                `Connection error handlers are built once per process, at start, in a container that has a`,
                `request's services but no tenant and no identity: a handler may depend only on root services.`,
                reason
            ].join(" "),
            { cause }
        );
        this.name = "SqlConnectionErrorHandlersBuildError";
    }
}
