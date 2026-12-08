import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { GatewayError } from "@webiny/app/errors/index.js";
import { LOCK_RECORD_FIELDS } from "~/features/graphqlFields.js";
import { ERROR_FIELDS } from "~/features/graphqlFields.js";
import { AcquireLockGateway as GatewayAbstraction } from "./abstractions.js";
import { type IAcquireLockParams } from "./abstractions.js";
import type { IRecordLockingError } from "~/types.js";
import type { IRecordLockingLockRecord } from "~/types.js";

interface AcquireLockResponse {
    recordLocking: {
        updateEntryLock: {
            data: IRecordLockingLockRecord | null;
            error: IRecordLockingError | null;
        };
    };
}

const ACQUIRE_LOCK_MUTATION = /* GraphQL */ `
    mutation RecordLockingUpdateEntryLock($id: ID!, $type: String!) {
        recordLocking {
            updateEntryLock(id: $id, type: $type) {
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

class AcquireLockGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(params: IAcquireLockParams): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<AcquireLockResponse>({
                query: ACQUIRE_LOCK_MUTATION,
                variables: { id: params.id, type: params.type }
            });

            return response.recordLocking.updateEntryLock;
        });

        if (!data) {
            throw new GatewayError({ message: "Failed to acquire lock" });
        }

        return data;
    }
}

export const AcquireLockGateway = GatewayAbstraction.createImplementation({
    implementation: AcquireLockGatewayImpl,
    dependencies: [MainGraphQLClient]
});
