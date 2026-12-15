export interface NodeValidationIssues {
    title: string | null;
    /** By `data` key: the type form's `errors`. */
    data: Record<string, string>;
    /** By custom field id. */
    extensions: Record<string, string>;
    /** By override key (`nodes.<id>.overrides.<overrideKey>`). */
    overrides: Record<string, string>;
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

export interface MenuIssues {
    title: string | null;
    /** By setting key (`settings.<key>`). */
    settings: Record<string, string>;
}

export interface MappedValidationIssues {
    menu: MenuIssues;
    byNode: Record<string, NodeValidationIssues>;
    /** Issues without a node or a menu field, shown above the tree. */
    general: string[];
}

const NODES_PREFIX = "nodes.";
const DATA_PREFIX = "data.";
const EXTENSIONS_PREFIX = "extensions.";
const OVERRIDES_PREFIX = "overrides.";
const MENU_TITLE_PATH = "title";
const SETTINGS_PREFIX = "settings.";

interface IssueTarget {
    nodeId: string;
    /** The path after `nodes.<id>.`; empty for the node itself. */
    tail: string;
}

/** The save validation issues of a menu, by menu field, node and node field. */
export class ValidationIssues {
    public static map(issues: GatewayValidationIssue[]): MappedValidationIssues {
        const menu: MenuIssues = { title: null, settings: {} };
        const byNode: Record<string, NodeValidationIssues> = {};
        const general: string[] = [];

        for (const issue of issues) {
            if (!issue.nodeId && issue.path === MENU_TITLE_PATH) {
                menu.title = menu.title ?? issue.message;
                continue;
            }
            if (
                !issue.nodeId &&
                issue.path.startsWith(SETTINGS_PREFIX) &&
                issue.path.length > SETTINGS_PREFIX.length
            ) {
                const settingKey = issue.path.slice(SETTINGS_PREFIX.length);
                ValidationIssues.setOnce(menu.settings, settingKey, issue.message);
                continue;
            }
            const target = ValidationIssues.target(issue);
            if (!target) {
                general.push(issue.message);
                continue;
            }
            if (!Object.hasOwn(byNode, target.nodeId)) {
                byNode[target.nodeId] = {
                    title: null,
                    data: {},
                    extensions: {},
                    overrides: {},
                    other: []
                };
            }
            const nodeIssues = byNode[target.nodeId];
            const { tail } = target;

            if (tail === "title") {
                nodeIssues.title = nodeIssues.title ?? issue.message;
            } else if (tail.startsWith(DATA_PREFIX) && tail.length > DATA_PREFIX.length) {
                const dataKey = tail.slice(DATA_PREFIX.length);
                ValidationIssues.setOnce(nodeIssues.data, dataKey, issue.message);
            } else if (
                tail.startsWith(EXTENSIONS_PREFIX) &&
                tail.length > EXTENSIONS_PREFIX.length
            ) {
                const fieldId = tail.slice(EXTENSIONS_PREFIX.length);
                ValidationIssues.setOnce(nodeIssues.extensions, fieldId, issue.message);
            } else if (tail.startsWith(OVERRIDES_PREFIX) && tail.length > OVERRIDES_PREFIX.length) {
                const overrideKey = tail.slice(OVERRIDES_PREFIX.length);
                ValidationIssues.setOnce(nodeIssues.overrides, overrideKey, issue.message);
            } else {
                nodeIssues.other.push(issue.message);
            }
        }

        return { menu, byNode, general };
    }

    /** The node from `nodeId`, else from the `nodes.<id>` path prefix. */
    private static target(issue: GatewayValidationIssue): IssueTarget | null {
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
    }

    /** The first message of a field wins. */
    private static setOnce(target: Record<string, string>, key: string, message: string): void {
        if (!Object.hasOwn(target, key)) {
            target[key] = message;
        }
    }
}
