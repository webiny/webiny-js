import { MainGraphQLClient } from "@webiny/app/features/mainGraphQLClient/abstractions.js";
import { unwrapGraphQLResponse } from "@webiny/app/features/graphqlClient/index.js";
import { LOCK_RECORD_FIELDS } from "~/features/graphqlFields.js";
import { ERROR_FIELDS } from "~/features/graphqlFields.js";
import { CheckLockStatusGateway as GatewayAbstraction } from "./abstractions.js";
import { type ICheckLockStatusParams } from "./abstractions.js";
import type { IRecordLockingError } from "~/types.js";
import type { IRecordLockingLockRecord } from "~/types.js";

interface CheckLockStatusResponse {
    recordLocking: {
        getLockedEntryLockRecord: {
            data: IRecordLockingLockRecord | null;
            error: IRecordLockingError | null;
        };
    };
}

const CHECK_LOCK_STATUS_QUERY = /* GraphQL */ `
    query RecordLockingGetLockedEntryLockRecord($id: ID!, $type: String!) {
        recordLocking {
            getLockedEntryLockRecord(id: $id, type: $type) {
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

class CheckLockStatusGatewayImpl implements GatewayAbstraction.Interface {
    constructor(private client: MainGraphQLClient.Interface) {}

    async execute(params: ICheckLockStatusParams): GatewayAbstraction.Return {
        const { data } = await unwrapGraphQLResponse(async () => {
            const response = await this.client.execute<CheckLockStatusResponse>({
                query: CHECK_LOCK_STATUS_QUERY,
                variables: { id: params.id, type: params.type }
            });

            return response.recordLocking.getLockedEntryLockRecord;
        });
        return data;
    }
}

export const CheckLockStatusGateway = GatewayAbstraction.createImplementation({
    implementation: CheckLockStatusGatewayImpl,
    dependencies: [MainGraphQLClient]
});
