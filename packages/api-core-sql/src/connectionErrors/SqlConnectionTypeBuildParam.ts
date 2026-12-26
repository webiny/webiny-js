/*
 * The project config (`webiny.config.tsx`) imports this module to name the build param, and must not
 * load the API's runtime: import only modules that don't load it either, by their deep path.
 */
import { TenantStorageId } from "@webiny/api-core/features/tenancy/TenantStorages/TenantStorageId.js";

/** What the param is read through: the API's `BuildParams` (`get` gives `null` for a param not set). */
export interface ISqlConnectionTypeBuildParamsReader {
    get<T = unknown>(key: string): T | null;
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

    /** The param of a storage; no id (or an empty one) is the project's main storage. */
    public static forStorage(storageId?: string): SqlConnectionTypeBuildParam {
        const id = TenantStorageId.orMain(storageId || undefined);
        return new SqlConnectionTypeBuildParam(id.toString());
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
     * The connection type's name this param holds, read through `buildParams`, or `null` when the
     * storage has none. A param that holds anything but a non-empty string is a configuration error:
     * it throws, naming the storage and the param.
     */
    public readTypeName(buildParams: ISqlConnectionTypeBuildParamsReader): string | null {
        const value = buildParams.get<unknown>(this.key);
        if (value === null || value === undefined) {
            return null;
        }
        if (typeof value !== "string" || !value) {
            throw new Error(
                `Storage "${this.storageId}": the build param "${this.key}" must name a connection type, but it holds ${JSON.stringify(value)}.`
            );
        }
        return value;
    }
}
