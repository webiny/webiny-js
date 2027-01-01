const MOVE_FIELDS = /* GraphQL */ `
    id
    tenantId
    source
    target
    status
    startedOn
    requestedOn
    switchedOn
    finishedOn
    steps {
        name
        startedOn
        finishedOn
    }
    copied {
        kind
        label
        done
        total
    }
    report {
        missingModels
        unrecognised {
            count
            examples
        }
    }
    rounds {
        startedOn
        finishedOn
        changes {
            kind
            added
            changed
            deleted
        }
    }
    roundCount
    conflicts {
        count
        first {
            kind
            key
            reason
            field
            message
        }
    }
    error {
        code
        message
    }
`;
const ERROR_FIELDS = "error { code message }";
const MOVE_RESULT = `{ data { ${MOVE_FIELDS} } ${ERROR_FIELDS} }`;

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
const LIST_MOVES = tenantManager(
    "query",
    "($ids: [ID!]!)",
    `listTenantMoves(tenantIds: $ids) ${MOVE_RESULT}`
);
const GET_MOVE = tenantManager(
    "query",
    "($id: ID!)",
    `getTenantMove(tenantId: $id) { data { move { ${MOVE_FIELDS} } waitingTasks catchesUpUntil } ${ERROR_FIELDS} }`
);
const MOVE = tenantManager(
    "mutation",
    "($id: ID!, $storage: ID!)",
    `moveTenantToStorage(tenantId: $id, storage: $storage) ${MOVE_RESULT}`
);
const CANCEL = tenantManager(
    "mutation",
    "($id: ID!, $moveId: ID!)",
    `cancelTenantMove(tenantId: $id, moveId: $moveId) ${MOVE_RESULT}`
);
const RETRY = tenantManager(
    "mutation",
    "($id: ID!, $moveId: ID!)",
    `retryTenantMove(tenantId: $id, moveId: $moveId) ${MOVE_RESULT}`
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

    public move(id: string, storage: string) {
        return this.send(MOVE, { id, storage });
    }

    public cancel(id: string, moveId: string) {
        return this.send(CANCEL, { id, moveId });
    }

    public retry(id: string, moveId: string) {
        return this.send(RETRY, { id, moveId });
    }

    public listMoves(ids: string[]) {
        return this.send(LIST_MOVES, { ids });
    }

    /* The tenant's latest move, and how many of its tasks wait. */
    public getMove(id: string) {
        return this.send(GET_MOVE, { id });
    }

    /* `undefined` when the tenant was never moved. */
    public async findMove(id: string) {
        const { data } = await this.listMoves([id]);
        return data[0];
    }

    /* The name of the step the tenant's latest move is at. */
    public async getStep(id: string): Promise<string> {
        return (await this.findMove(id)).steps.at(-1).name;
    }

    private async send(query: string, variables: Record<string, unknown>) {
        return (await this.sendAsRoot(query, variables)).tenantManager.result;
    }
}
