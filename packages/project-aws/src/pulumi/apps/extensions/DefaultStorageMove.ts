import { GracefulError } from "@webiny/project";
import { DefaultStorage } from "./DefaultStorage.js";
import type { TenantStorage } from "./TenantStorage.js";

export interface DefaultStorageMoveParams {
    /** `undefined`: a main storage that can't be told, on a core deployed before it was recorded. */
    deployed: DefaultStorage | undefined;
    configured: DefaultStorage | undefined;
    /** The tenant storages the config declares. */
    tenantStorages: TenantStorage[];
    /** The lines the config needs to run on DynamoDB again (`DefaultStorage.dynamoDbLinesToAdd`). */
    dynamoDbLines: string;
}

/**
 * A deployed project's default storage moved to, from, or between tenant storages. A change between
 * two main storages isn't one: other checks decide about it.
 */
export class DefaultStorageMove {
    private constructor(private readonly params: DefaultStorageMoveParams) {}

    public static find(params: DefaultStorageMoveParams): DefaultStorageMove | undefined {
        const from = params.deployed?.tenantStorage;
        const to = params.configured?.tenantStorage;
        if (!from && !to) {
            return undefined;
        }
        if (from && from.id === to?.id && from.isKeptBy(to)) {
            return undefined;
        }
        return new DefaultStorageMove(params);
    }

    public toError(): GracefulError {
        const { deployed, configured } = this.params;
        const from = deployed?.describe() ?? DefaultStorage.postgresComponentOf(undefined);
        const names = [from];
        let change = "Your config has no default storage.";
        if (configured) {
            names.push(configured.describe());
            change = "Your config makes %s the default storage.";
        }

        return GracefulError.from(
            new Error("Moving the default storage isn't supported yet."),
            [
                `The project was deployed with %s as its default storage: the root tenant and every tenant's record are in it. ${change} The API would start without them.`,
                "",
                "Change your %s config file back: %s."
            ].join("\n"),
            ...names,
            "webiny.config.tsx",
            this.describeWayBack()
        );
    }

    private describeWayBack(): string {
        const steps: string[] = [];
        const { deployed, configured, dynamoDbLines } = this.params;
        const from = deployed?.tenantStorage;
        const to = configured?.tenantStorage;

        if (to && to.id !== from?.id) {
            steps.push(`remove \`default\` from storage "${to.id}"`);
        } else if (configured && !to) {
            steps.push(`remove ${configured.toConfigLines()}`);
        }

        if (from) {
            steps.push(this.describePuttingBack(from));
        } else if (deployed?.isDynamoDb()) {
            steps.push(`add ${dynamoDbLines}`);
        } else {
            steps.push(`add ${DefaultStorage.postgresComponentOf(deployed)}`);
        }
        return steps.join(", and ");
    }

    private describePuttingBack(storage: TenantStorage): string {
        const declared = this.params.tenantStorages.find(({ id }) => id === storage.id);
        if (!storage.isKeptBy(declared)) {
            return `declare storage "${storage.id}" with ${storage.component} again, marked with \`default\``;
        }
        if (declared?.retired) {
            return `put \`default\` back on storage "${storage.id}" in place of \`retired\``;
        }
        return `put \`default\` back on storage "${storage.id}"`;
    }
}
