import type { Container } from "@webiny/di";
import { getRootRequestContainer } from "@webiny/api-composition-core";
import { attachSqlConnectionErrorHandlers } from "@webiny/api-core-sql";

/**
 * Gives every Postgres storage's connection registered in the root the error handlers of its
 * connection type, read from the root's throwaway container with a request's registration, which
 * the CORS allowed headers share. Call it after the storages register. Running it again skips the
 * connections that have theirs, so the tenant storages and the default storage may each call it.
 */
export const attachStorageConnectionErrorHandlers = async (root: Container): Promise<void> => {
    const { container, registrationError } = await getRootRequestContainer(root);
    attachSqlConnectionErrorHandlers({ root, requestContainer: container, registrationError });
};
