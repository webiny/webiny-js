import { NavigationMenuPersistenceError } from "./errors.js";

/** A navigation menu field stored as a JSON string. */
export class MenuStoredJson {
    public static parse<T>(stored: string | null | undefined, field: string, fallback: T): T {
        if (!stored) {
            return fallback;
        }
        try {
            const parsed: T = JSON.parse(stored);
            return parsed;
        } catch (error) {
            const cause = new Error(`Stored navigation menu "${field}" is not valid JSON.`, {
                cause: error
            });
            throw new NavigationMenuPersistenceError(cause);
        }
    }
}
