import type { SqlConnectionType } from "./abstractions.js";
import type { SqlConnectionTypeBuildParam } from "./SqlConnectionTypeBuildParam.js";

/**
 * The registered connection types, and the rule for finding one by name: exactly one type may have
 * it. A name no type has, or a name two types share, is a configuration error that names the storage
 * whose build param asked for it.
 */
export class SqlConnectionTypes {
    public static from(types: readonly SqlConnectionType.Interface[]): SqlConnectionTypes {
        return new SqlConnectionTypes([...types]);
    }

    private constructor(private readonly types: readonly SqlConnectionType.Interface[]) {}

    /** The one type registered under `name`, which the storage's `buildParam` holds. */
    public named(
        name: string,
        buildParam: SqlConnectionTypeBuildParam
    ): SqlConnectionType.Interface {
        const matching = this.types.filter(type => type.name === name);
        if (matching.length === 0) {
            throw new Error(
                `Storage "${buildParam.storageId}" uses the SQL connection type "${name}" (build param "${buildParam}"), but no connection type of that name is registered. The API extension that adds the storage registers it: check that it is in webiny.config and the API was built with it.`
            );
        }
        if (matching.length > 1) {
            throw new Error(
                `Storage "${buildParam.storageId}" uses the SQL connection type "${name}", which is registered ${matching.length} times. A connection type's name must be unique.`
            );
        }
        return matching[0];
    }
}
