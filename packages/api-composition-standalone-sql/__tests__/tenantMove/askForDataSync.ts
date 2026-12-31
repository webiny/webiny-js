const GET_DATA_SYNC = /* GraphQL */ `
    query GetDataSync {
        tenantManager {
            isDataSyncPossible
            getDataSync {
                data {
                    id
                    status
                }
                error {
                    code
                }
            }
        }
    }
`;

interface DataSyncAnswer {
    isPossible: boolean;
    sync: { id: string; status: string } | null;
    code: string | undefined;
}

/* What the admin of a tenant asks. `send` sends a query to that tenant's API, and answers with the data. */
export const askForDataSync = async (
    send: (query: string) => Promise<any>
): Promise<DataSyncAnswer> => {
    const { isDataSyncPossible, getDataSync } = (await send(GET_DATA_SYNC)).tenantManager;
    return {
        isPossible: isDataSyncPossible,
        sync: getDataSync.data,
        code: getDataSync.error?.code
    };
};
