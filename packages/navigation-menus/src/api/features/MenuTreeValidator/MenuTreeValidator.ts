import { z } from "zod";
import type { NavigationNodeType } from "~/api/contracts/index.js";
import type { NavigationMenuNode } from "~/api/contracts/index.js";
import { MenuTreeValidator as ValidatorAbstraction } from "./abstractions.js";
import { NodeTypeRegistry } from "~/api/features/NodeTypeRegistry/abstractions.js";
import { NodeFieldRegistry } from "~/api/features/NodeFields/abstractions/index.js";
import type { NavigationMenuValidationIssue } from "~/api/domain/errors.js";
import { MAX_LIST_NODES } from "~/api/domain/constants.js";
import { MAX_NODE_DEPTH } from "~/api/domain/constants.js";
import { MAX_TOTAL_NODES } from "~/api/domain/constants.js";
import { NODE_ID_PATTERN } from "~/api/domain/constants.js";
import { MenuTree } from "~/api/domain/MenuTree.js";

const MAX_TITLE_LENGTH = 200;

/** Structural cap in every mode, so a very deep payload cannot overflow the stack. */
const MAX_STRUCTURAL_DEPTH = 100;

const recordSchema = z.record(z.string(), z.unknown());

const nodeShapeSchema = z
    .object({
        id: z.string(),
        type: z.string(),
        title: z.string().optional(),
        targetTitle: z.string().optional(),
        hidden: z.boolean().optional(),
        openIn: z.enum(["self", "blank"]).optional(),
        data: recordSchema,
        overrides: recordSchema.optional(),
        extensions: recordSchema,
        expandPlacement: z.enum(["children", "inline"]).optional(),
        children: z.array(z.unknown()),
        sourceNodeId: z.string().optional(),
        movedBySync: z.boolean().optional(),
        excludedFromSync: z.boolean().optional(),
        restorePending: z.literal(true).optional(),
        needsTranslation: z.boolean().optional(),
        missingTranslation: z.boolean().optional(),
        changedBySync: z.boolean().optional(),
        sourceTitleBefore: z.string().optional(),
        sourceTextHash: z.string().optional()
    })
    // Only a tombstone can wait for a restore.
    .refine(node => node.restorePending === undefined || node.excludedFromSync === true);

/** A node payload that failed the shape check; only its id is read, to point the issue at it. */
interface RawNodeCandidate {
    id?: unknown;
}

interface TreeMeasure {
    depth: number;
    listNodes: number;
}

class MenuTreeValidatorImpl implements ValidatorAbstraction.Interface {
    public constructor(
        private readonly nodeTypes: NodeTypeRegistry.Interface,
        private readonly nodeFields: NodeFieldRegistry.Interface
    ) {}

    public async execute(
        input: ValidatorAbstraction.Input
    ): Promise<NavigationMenuValidationIssue[]> {
        const { tree, previousTree, mode } = input;
        const issues: NavigationMenuValidationIssue[] = [];

        if (!Array.isArray(tree)) {
            return [{ path: "nodes", code: "invalidShape", message: "Nodes must be an array." }];
        }

        const previousLimits = mode === "editor" ? this.measure(previousTree) : undefined;
        const depthLimit = Math.max(MAX_NODE_DEPTH, previousLimits?.depth ?? 0);
        const listLimit = Math.max(MAX_LIST_NODES, previousLimits?.listNodes ?? 0);

        const seenIds = new Set<string>();
        const typedNodes = new Map<string, NavigationMenuNode[]>();
        let shapeFailed = false;
        let listNodeCount = 0;
        let listLimitReported = false;
        let totalNodeCount = 0;

        const walk = (nodes: unknown[], depth: number, basePath: string) => {
            nodes.forEach((raw, index) => {
                if (totalNodeCount > MAX_TOTAL_NODES) {
                    return;
                }
                const shape = nodeShapeSchema.safeParse(raw);
                if (!shape.success) {
                    shapeFailed = true;
                    const candidate = raw as RawNodeCandidate | null;
                    const rawId = candidate?.id;
                    const hasId = typeof rawId === "string";
                    issues.push({
                        path: hasId ? `nodes.${rawId}` : `${basePath}[${index}]`,
                        nodeId: hasId ? rawId : undefined,
                        code: "invalidShape",
                        message: "Node does not have a valid shape."
                    });
                    return;
                }
                const node = raw as NavigationMenuNode;
                const path = `nodes.${node.id}`;

                totalNodeCount++;
                if (totalNodeCount > MAX_TOTAL_NODES) {
                    shapeFailed = true;
                    issues.push({
                        path,
                        nodeId: node.id,
                        code: "maxTotalNodes",
                        message: `A menu can contain at most ${MAX_TOTAL_NODES} nodes.`
                    });
                    return;
                }

                if (depth > MAX_STRUCTURAL_DEPTH) {
                    shapeFailed = true;
                    issues.push({
                        path,
                        nodeId: node.id,
                        code: "invalidShape",
                        message: "Menu is nested too deep."
                    });
                    return;
                }

                if (!NODE_ID_PATTERN.test(node.id)) {
                    issues.push({
                        path,
                        nodeId: node.id,
                        code: "invalidId",
                        message: `Node id "${node.id}" is invalid.`
                    });
                }
                if (seenIds.has(node.id)) {
                    issues.push({
                        path,
                        nodeId: node.id,
                        code: "duplicateId",
                        message: `Node id "${node.id}" is used more than once.`
                    });
                }
                seenIds.add(node.id);

                // Tombstones are checked for shape and a unique id only.
                if (node.excludedFromSync) {
                    if (node.children.length > 0) {
                        shapeFailed = true;
                        issues.push({
                            path,
                            nodeId: node.id,
                            code: "invalidShape",
                            message: "A node excluded from sync cannot have children."
                        });
                    }
                    return;
                }

                if (mode === "structure") {
                    walk(node.children, depth + 1, `${path}.children`);
                    return;
                }

                // The limits are reported only when the save makes them worse than before.
                let descend = true;
                if (mode === "editor" && depth > depthLimit) {
                    descend = false;
                    issues.push({
                        path,
                        nodeId: node.id,
                        code: "maxDepth",
                        message: `Menus can be nested at most ${MAX_NODE_DEPTH} levels deep.`
                    });
                }

                const nodeType = this.nodeTypes.get(node.type);
                if (nodeType) {
                    const dataValid = this.validateKnownNode(node, nodeType, mode, issues);
                    if (mode === "editor") {
                        // `type.validate` only receives nodes whose data passed `dataSchema`.
                        if (dataValid) {
                            const list = typedNodes.get(node.type) ?? [];
                            list.push(node);
                            typedNodes.set(node.type, list);
                        }
                        if (nodeType.expands) {
                            listNodeCount++;
                            if (listNodeCount > listLimit && !listLimitReported) {
                                listLimitReported = true;
                                issues.push({
                                    path,
                                    nodeId: node.id,
                                    code: "maxListNodes",
                                    message: `A menu can contain at most ${MAX_LIST_NODES} list nodes.`
                                });
                            }
                        }
                    }
                }

                if (descend) {
                    walk(node.children, depth + 1, `${path}.children`);
                }
            });
        };

        walk(tree, 1, "nodes");

        if (mode !== "editor" || shapeFailed) {
            return issues;
        }

        const changed = MenuTree.changedNodeIds(previousTree ?? [], tree);
        const changedIds = new Set(changed);
        for (const [typeName, nodes] of typedNodes) {
            const nodeType = this.nodeTypes.get(typeName);
            if (!nodeType || !nodeType.validate) {
                continue;
            }
            const changed = nodes.filter(node => changedIds.has(node.id));
            if (changed.length === 0) {
                continue;
            }
            const typeIssues = await nodeType.validate(changed);
            for (const issue of typeIssues) {
                issues.push({
                    path: `nodes.${issue.nodeId}.${issue.path}`,
                    nodeId: issue.nodeId,
                    code: "invalidData",
                    message: issue.message
                });
            }
        }

        return issues;
    }

    /** Max depth and list node count of a stored tree, ignoring tombstones. */
    private measure(tree: unknown): TreeMeasure {
        const measure: TreeMeasure = { depth: 0, listNodes: 0 };
        if (!Array.isArray(tree)) {
            return measure;
        }
        const visit = (nodes: NavigationMenuNode[], depth: number) => {
            for (const node of nodes) {
                if (node.excludedFromSync) {
                    continue;
                }
                measure.depth = Math.max(measure.depth, depth);
                if (this.nodeTypes.get(node.type)?.expands) {
                    measure.listNodes++;
                }
                if (depth < MAX_STRUCTURAL_DEPTH) {
                    visit(node.children, depth + 1);
                }
            }
        };
        visit(tree, 1);
        return measure;
    }

    private validateKnownNode(
        node: NavigationMenuNode,
        nodeType: NavigationNodeType.Interface,
        mode: ValidatorAbstraction.Input["mode"],
        issues: NavigationMenuValidationIssue[]
    ): boolean {
        const path = `nodes.${node.id}`;

        const data = nodeType.dataSchema.safeParse(node.data);
        if (!data.success) {
            for (const issue of data.error.issues) {
                const suffix = issue.path.map(String).join(".");
                issues.push({
                    path: suffix ? `${path}.data.${suffix}` : `${path}.data`,
                    nodeId: node.id,
                    code: "invalidData",
                    message: issue.message
                });
            }
        }

        if (mode !== "system") {
            const title = node.title ?? "";
            if (nodeType.titleRequired(node) && title.trim() === "") {
                issues.push({
                    path: `${path}.title`,
                    nodeId: node.id,
                    code: "titleRequired",
                    message: "Title is required."
                });
            }
            if (title.length > MAX_TITLE_LENGTH) {
                issues.push({
                    path: `${path}.title`,
                    nodeId: node.id,
                    code: "titleTooLong",
                    message: `Title can be at most ${MAX_TITLE_LENGTH} characters long.`
                });
            }
        }

        if ((!nodeType.allowsChildren(node) || nodeType.expands) && node.children.length > 0) {
            issues.push({
                path: `${path}.children`,
                nodeId: node.id,
                code: "childrenNotAllowed",
                message: `Nodes of type "${node.type}" cannot have children.`
            });
        }

        if (node.expandPlacement !== undefined && !nodeType.expands) {
            issues.push({
                path: `${path}.expandPlacement`,
                nodeId: node.id,
                code: "placementNotAllowed",
                message: `Nodes of type "${node.type}" do not expand.`
            });
        }

        for (const issue of this.nodeFields.validate(node.extensions)) {
            issues.push({
                path: `${path}.extensions.${issue.fieldId}`,
                nodeId: node.id,
                code: "invalidField",
                message: issue.message
            });
        }

        return data.success;
    }
}

export const MenuTreeValidator = ValidatorAbstraction.createImplementation({
    implementation: MenuTreeValidatorImpl,
    dependencies: [NodeTypeRegistry, NodeFieldRegistry]
});
