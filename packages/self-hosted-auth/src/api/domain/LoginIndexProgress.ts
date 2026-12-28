/* How far one storage's existing logins were added to root's map of emails. */
export interface LoginIndexRecord {
    storage: string;
    /* The last user whose login was added, or `null` once all of them were. */
    after: string | null;
}

interface LoginStorage {
    id: string;
    isDefault: boolean;
}

/* Which storages' existing logins are in root's map, and where to continue with the others. */
export class LoginIndexProgress {
    private constructor(private readonly places: ReadonlyMap<string, string | null>) {}

    static fromRecords(records: LoginIndexRecord[]): LoginIndexProgress {
        return new LoginIndexProgress(
            new Map(records.map(({ storage, after }) => [storage, after]))
        );
    }

    static partRecord(storageId: string, after: string): LoginIndexRecord {
        return { storage: storageId, after };
    }

    static doneRecord(storageId: string): LoginIndexRecord {
        return { storage: storageId, after: null };
    }

    isDone(storageId: string): boolean {
        return this.places.get(storageId) === null;
    }

    /*
     * The ids of the storages whose logins aren't all in the map, in groups to go through in order.
     * Until the map, a login without a chosen tenant was looked up on the default storage, so its
     * logins keep an email that another storage has too: no other storage may add one before.
     */
    getMissing(storages: readonly LoginStorage[]): string[][] {
        const missing = storages.filter(({ id }) => !this.isDone(id));
        const defaults = missing.filter(storage => storage.isDefault);
        const others = missing.filter(storage => !storage.isDefault);
        return [defaults, others]
            .filter(group => group.length > 0)
            .map(group => group.map(({ id }) => id));
    }

    /* The same, but only what has to be done for one storage's logins to be in the map. */
    getMissingUpTo(storageId: string, storages: readonly LoginStorage[]): string[][] {
        return this.getMissing(
            storages.filter(({ id, isDefault }) => isDefault || id === storageId)
        );
    }

    /* The user to continue after, or `null` to start with the first one. */
    getPlace(storageId: string): string | null {
        return this.places.get(storageId) ?? null;
    }
}
