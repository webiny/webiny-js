/** The issues of one node, by the field they belong to (Decision 9). */
export interface NodeValidationIssues {
    title: string | null;
    /** By `data` key: the type form's `errors`. */
    data: Record<string, string>;
    /** By custom field id. */
    extensions: Record<string, string>;
    /** Shown in an `Alert` at the top of the node form. */
    other: string[];
}

/** An issue of `NavigationMenus/Menu/ValidationError` (`error.data.issues`). */
export interface GatewayValidationIssue {
    path: string;
    nodeId?: string;
    code: string;
    message: string;
}

export interface MappedValidationIssues {
    byNode: Record<string, NodeValidationIssues>;
    /** Issues without a node, shown above the tree. */
    general: string[];
}

const NODES_PREFIX = "nodes.";
const DATA_PREFIX = "data.";
const EXTENSIONS_PREFIX = "extensions.";

interface IssueTarget {
    nodeId: string;
    /** The path after `nodes.<id>.`; empty for the node itself. */
    tail: string;
}

/** The node from `nodeId`, else from the `nodes.<id>` path prefix. */
const issueTarget = (issue: GatewayValidationIssue): IssueTarget | null => {
    if (issue.nodeId) {
        const prefix = `${NODES_PREFIX}${issue.nodeId}`;
        if (issue.path === prefix) {
            return { nodeId: issue.nodeId, tail: "" };
        }
        if (issue.path.startsWith(`${prefix}.`)) {
            return { nodeId: issue.nodeId, tail: issue.path.slice(prefix.length + 1) };
        }
        return { nodeId: issue.nodeId, tail: "" };
    }
    if (!issue.path.startsWith(NODES_PREFIX)) {
        return null;
    }
    const rest = issue.path.slice(NODES_PREFIX.length);
    const dot = rest.indexOf(".");
    const nodeId = dot === -1 ? rest : rest.slice(0, dot);
    if (!nodeId) {
        return null;
    }
    return { nodeId, tail: dot === -1 ? "" : rest.slice(dot + 1) };
};

/** The first message of a field wins. */
const setOnce = (target: Record<string, string>, key: string, message: string): void => {
    if (!Object.hasOwn(target, key)) {
        target[key] = message;
    }
};

export const mapValidationIssues = (issues: GatewayValidationIssue[]): MappedValidationIssues => {
    const byNode: Record<string, NodeValidationIssues> = {};
    const general: string[] = [];

    for (const issue of issues) {
        const target = issueTarget(issue);
        if (!target) {
            general.push(issue.message);
            continue;
        }
        if (!Object.hasOwn(byNode, target.nodeId)) {
            byNode[target.nodeId] = { title: null, data: {}, extensions: {}, other: [] };
        }
        const nodeIssues = byNode[target.nodeId];
        const { tail } = target;

        if (tail === "title") {
            nodeIssues.title = nodeIssues.title ?? issue.message;
        } else if (tail.startsWith(DATA_PREFIX) && tail.length > DATA_PREFIX.length) {
            setOnce(nodeIssues.data, tail.slice(DATA_PREFIX.length), issue.message);
        } else if (tail.startsWith(EXTENSIONS_PREFIX) && tail.length > EXTENSIONS_PREFIX.length) {
            setOnce(nodeIssues.extensions, tail.slice(EXTENSIONS_PREFIX.length), issue.message);
        } else {
            nodeIssues.other.push(issue.message);
        }
    }

    return { byNode, general };
};
