import { PersistenceError } from "~/api/domain/PersistenceError.js";

export class AssignmentPersistenceError extends PersistenceError {
    override readonly code = "Workflows/Assignment/PersistenceError" as const;

    constructor(error: unknown) {
        super("The review assignments could not be read or saved.", error);
    }
}
