/* Plain JSON. */
export interface ModelSyncPlaceData {
    /* The id of the storage. */
    storage: string;
    cursor: string;
}

/*
 * Where the sync of a model's storage goes on. A cursor only means something on the storage it came from,
 * and the tenant can have been moved to another one since.
 */
export class ModelSyncPlace {
    private constructor(private readonly data: ModelSyncPlaceData | null) {}

    static start(): ModelSyncPlace {
        return new ModelSyncPlace(null);
    }

    static at(storage: string, cursor: string | null): ModelSyncPlace {
        return new ModelSyncPlace(cursor === null ? null : { storage, cursor });
    }

    /* Starts over when it's a place on another storage. */
    static resume(data: ModelSyncPlaceData | null | undefined, storage: string): ModelSyncPlace {
        return data?.storage === storage ? new ModelSyncPlace(data) : ModelSyncPlace.start();
    }

    get cursor(): string | null {
        return this.data?.cursor ?? null;
    }

    toData(): ModelSyncPlaceData | null {
        return this.data;
    }
}
