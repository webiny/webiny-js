/*
 * No imports: the project config (`webiny.config.tsx`) imports this module to name the build param,
 * and must not load the API's runtime.
 */

/** A registered build param, as `BuildParam` holds it. */
export interface ISqlConnectionTypeBuildParamEntry {
    readonly key: string;
    readonly value: unknown;
}

/**
 * The build param that names a storage's connection type: `SqlConnectionType/<storage id>`, with
 * the type's name as its value. One per storage: build params are written one file per name, so two
 * storages sharing one would overwrite each other. A storage without one has no type, and only the
 * database's own rules decide about its connection errors.
 */
export class SqlConnectionTypeBuildParam {
    /** The prefix of the build params that name a storage's connection type. */
    public static readonly PREFIX = "SqlConnectionType/";

    /** The default storage's id (`TenantStorageId.DEFAULT`). */
    private static readonly DEFAULT_STORAGE_ID = "default";

    /** The param of a storage; no id (or an empty one) is the default storage. */
    public static forStorage(storageId?: string): SqlConnectionTypeBuildParam {
        return new SqlConnectionTypeBuildParam(
            storageId || SqlConnectionTypeBuildParam.DEFAULT_STORAGE_ID
        );
    }

    private constructor(public readonly storageId: string) {}

    /** The build param's name. */
    public get key(): string {
        return `${SqlConnectionTypeBuildParam.PREFIX}${this.storageId}`;
    }

    public toString(): string {
        return this.key;
    }

    /**
     * The connection type's name this param holds among the registered build params, or `null` when
     * the storage has none. A param that holds anything but a non-empty string is a configuration
     * error: it throws, naming the storage and the param.
     */
    public readTypeName(params: readonly ISqlConnectionTypeBuildParamEntry[]): string | null {
        const key = this.key;
        const param = params.find(p => p.key === key);
        if (!param) {
            return null;
        }
        if (typeof param.value !== "string" || !param.value) {
            throw new Error(
                `Storage "${this.storageId}": the build param "${key}" must name a connection type, but it holds ${JSON.stringify(param.value)}.`
            );
        }
        return param.value;
    }
}
