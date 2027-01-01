interface StorageVisitResultParams<T> {
    storageIds: string[];
    results: Map<string, T>;
    failures: Map<string, Error>;
    unplaced: Error[];
}

/* What the storages answered with when each was asked once, and what is missing from the answer. */
export class StorageVisitResult<T> {
    private constructor(
        /* The storages that were asked for, also the ones that failed or have no tenants. */
        public readonly storageIds: readonly string[],
        private readonly results: ReadonlyMap<string, T>,
        /* Why a storage couldn't be visited, by its id. */
        public readonly failures: ReadonlyMap<string, Error>,
        /*
         * One for each tenant that is on no storage of this deploy: its record names none, or one that
         * is no longer declared. Nothing is known about its data, whichever storages were visited.
         */
        public readonly unplaced: readonly Error[]
    ) {}

    /* `results` and `failures` are by storage id. A storage without tenants is in neither. */
    static create<T>(params: StorageVisitResultParams<T>): StorageVisitResult<T> {
        const { storageIds, results, failures, unplaced } = params;
        return new StorageVisitResult(storageIds, results, failures, unplaced);
    }

    /* One per storage that was visited. */
    get answers(): T[] {
        return [...this.results.values()];
    }

    /* Everything that makes the answer incomplete. */
    get errors(): Error[] {
        return [...this.failures.values(), ...this.unplaced];
    }

    /* `false` for a storage that wasn't asked for: nothing is known about it. */
    hasNoTenants(storageId: string): boolean {
        const wasVisited = this.results.has(storageId) || this.failures.has(storageId);
        return this.storageIds.includes(storageId) && !wasVisited;
    }
}
