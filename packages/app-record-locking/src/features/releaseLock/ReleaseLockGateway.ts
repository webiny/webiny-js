import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { LOCK_RECORD_FIELDS } from "~/features/graphqlFields.js";
import { ERROR_FIELDS } from "~/features/graphqlFields.js";
import { ReleaseLockGateway as GatewayAbstraction } from "./abstractions.js";
import { type IReleaseLockParams } from "./abstractions.js";
import type { IRecordLockingError } from "~/types.js";
import type { IRecordLockingLockRecord } from "~/types.js";

interface ReleaseLockResponse {
    recordLocking: {
        unlockEntry: {
            data: IRecordLockingLockRecord | null;
            error: IRecordLockingError | null;
        };
    };
}

const RELEASE_LOCK_MUTATION = /* GraphQL */ `
    mutation RecordLockingUnlockEntry($id: ID!, $type: String!, $force: Boolean) {
        recordLocking {
            unlockEntry(id: $id, type: $type, force: $force) {
                data {
                    ${LOCK_RECORD_FIELDS}
                }
                error {
                    ${ERROR_FIELDS}
                }
            }
        }
    }
`;

class ReleaseLockGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(params: IReleaseLockParams): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<ReleaseLockResponse>({
                query: RELEASE_LOCK_MUTATION,
                variables: { id: params.id, type: params.type, force: false },
                keepalive: params.keepalive
            });

            return response.recordLocking.unlockEntry;
        });

        if (!data) {
            throw new GatewayError({ message: "Failed to release lock" });
        }

        return data;
    }
}

export const ReleaseLockGateway = GatewayAbstraction.createImplementation({
    implementation: ReleaseLockGatewayImpl,
    dependencies: [MainGraphQLClient]
});
