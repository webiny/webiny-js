import { parse } from "graphql";
import type { OperationDefinitionNode } from "graphql";

function getOperations(query: string): OperationDefinitionNode[] {
    try {
        const document = parse(query);
        return document.definitions.filter((definition): definition is OperationDefinitionNode => {
            return definition.kind === "OperationDefinition";
        });
    } catch {
        // The query is invalid, so no operations can be found.
        return [];
    }
}

/**
 * Returns the names of all named operations in the given query document.
 */
export function getOperationNames(query: string): string[] {
    const names: string[] = [];

    for (const operation of getOperations(query)) {
        if (operation.name) {
            names.push(operation.name.value);
        }
    }

    return names;
}

/**
 * Returns the name of the operation that contains the given character offset.
 * Falls back to the closest preceding operation, so a cursor placed between
 * two operations resolves to the one above it.
 */
export function getOperationNameAtOffset(query: string, offset: number): string | undefined {
    const operations = getOperations(query);
    if (operations.length < 2) {
        return undefined;
    }

    let match: OperationDefinitionNode | undefined;
    for (const operation of operations) {
        if (!operation.loc || operation.loc.start > offset) {
            break;
        }
        match = operation;
    }

    if (!match) {
        match = operations[0];
    }

    return match.name ? match.name.value : undefined;
}
