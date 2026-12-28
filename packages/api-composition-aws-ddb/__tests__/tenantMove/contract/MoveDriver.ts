const COPY_FIELDS = /* GraphQL */ `
    data {
        id
        tenantId
        source
        target
        status
        startedOn
        finishedOn
        switchedOn
        error {
            code
            message
        }
        report {
            missingModels
            unrecognised {
                count
                examples
            }
        }
    }
    error {
        code
        message
    }
`;

const tenantManager = (kind: "query" | "mutation", params: string, field: string) => {
    return `${kind} Run${params} { tenantManager { result: ${field} } }`;
};

const RESULT = "{ data error { code message } }";
const CREATE = tenantManager(
    "mutation",
    "($input: CreateTenantInput!)",
    `createTenant(input: $input) ${RESULT}`
);
const UPDATE = tenantManager(
    "mutation",
    "($id: ID!, $input: UpdateTenantInput!)",
    `updateTenant(tenantId: $id, input: $input) ${RESULT}`
);
const INSTALL_TENANT = tenantManager(
    "mutation",
    "($id: ID!)",
    `installTenant(tenantId: $id) ${RESULT}`
);
const DELETE = tenantManager("mutation", "($id: ID!)", `deleteTenant(tenantId: $id) ${RESULT}`);
const LIST_COPIES = tenantManager(
    "query",
    "($ids: [ID!]!)",
    `listStorageCopies(tenantIds: $ids) { ${COPY_FIELDS} }`
);
const COPY = tenantManager(
    "mutation",
    "($id: ID!, $storage: ID!)",
    `copyTenantToStorage(tenantId: $id, storage: $storage) { ${COPY_FIELDS} }`
);
const SWITCH = tenantManager(
    "mutation",
    "($id: ID!, $copyId: ID!)",
    `switchTenantStorage(tenantId: $id, copyId: $copyId) { ${COPY_FIELDS} }`
);

/* Sends a request to root's API, as its admin, and answers with the data. */
type Send = (query: string, variables: Record<string, unknown>) => Promise<any>;

/* What root's admin does in the Tenant Manager, and the copy probe's actions. */
export class MoveDriver {
    public constructor(private readonly sendAsRoot: Send) {}

    public async run(action: string, args: Record<string, unknown>): Promise<any> {
        const query = `mutation Probe($action: String!, $args: JSON!) {
            copyProbe(action: $action, args: $args)
        }`;
        return (await this.sendAsRoot(query, { action, args })).copyProbe;
    }

    public async createTenant(id: string, storage: string): Promise<void> {
        const input = { id, name: id, description: id, extensions: { storage } };
        await this.send(CREATE, { input });
        const installed = await this.send(INSTALL_TENANT, { id });
        if (installed.error) {
            throw new Error(installed.error.message);
        }
    }

    public updateTenant(id: string, input: Record<string, unknown>) {
        return this.send(UPDATE, { id, input });
    }

    public deleteTenant(id: string) {
        return this.send(DELETE, { id });
    }

    /* What the tenant's entry says in the Tenant Manager. By id: a list can come from OpenSearch. */
    public getEntryStorage(id: string): Promise<string> {
        return this.run("getEntryStorage", { tenant: "root", id });
    }

    public copy(id: string, storage: string) {
        return this.send(COPY, { id, storage });
    }

    public switch(id: string, copyId: string) {
        return this.send(SWITCH, { id, copyId });
    }

    public listCopies(ids: string[]) {
        return this.send(LIST_COPIES, { ids });
    }

    /* The tenant's latest copy. */
    public async getCopy(id: string) {
        const { data } = await this.listCopies([id]);
        return data[0];
    }

    private async send(query: string, variables: Record<string, unknown>) {
        return (await this.sendAsRoot(query, variables)).tenantManager.result;
    }
}
