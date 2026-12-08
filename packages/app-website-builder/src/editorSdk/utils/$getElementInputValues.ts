import type { ComponentManifest } from "@webiny/website-builder-sdk";
import type { Document } from "@webiny/website-builder-sdk";
import { BindingsResolver } from "@webiny/website-builder-sdk";
import { ContentEntryBindingsResolver } from "@webiny/website-builder-sdk";
import { ComponentManifestToAstConverter } from "@webiny/website-builder-sdk";
import { type InputAstNode } from "@webiny/website-builder-sdk";
import { $getEditableElement } from "./$getEditableElement.js";

/**
 * Build a content-entry decorator around a plain BindingsResolver,
 * seeding pre-resolved entries from the document cache when available.
 */
function createResolver(document: Document) {
    const embedded = document.__cache?.contentEntries as Record<string, unknown> | undefined;
    const resolvedEntries = embedded ? new Map(Object.entries(embedded)) : undefined;
    return new ContentEntryBindingsResolver(new BindingsResolver(document.state), resolvedEntries);
}

export interface ResolvedElementInputs {
    [key: string]: any;
}

function resolveElement(
    document: Document,
    components: Record<string, ComponentManifest>,
    elementId: string,
    depth: number
): ResolvedElementInputs {
    const element = $getEditableElement(document, elementId);
    if (!element) {
        return {};
    }

    const manifest = components[element.component.name];
    if (!manifest) {
        return {};
    }

    const elementBindings = document.bindings[elementId] ?? {};
    const inputAst = ComponentManifestToAstConverter.convert(manifest.inputs ?? []);
    const resolver = createResolver(document);

    const [resolved] = resolver.resolveElement({
        element,
        elementBindings,
        inputAst
    });

    const inputs = resolved?.inputs ?? {};

    if (depth <= 0) {
        return inputs;
    }

    return resolveSlotsByAst(document, components, inputs, inputAst, depth);
}

/**
 * Walk the resolved inputs using the AST to identify slot values,
 * and resolve slot element IDs into their resolved inputs.
 */
function resolveSlotsByAst(
    document: Document,
    components: Record<string, ComponentManifest>,
    inputs: Record<string, any>,
    ast: InputAstNode[],
    depth: number
): Record<string, any> {
    const result: Record<string, any> = { ...inputs };

    for (const node of ast) {
        const value = inputs[node.name];
        if (value === undefined) {
            continue;
        }

        if (node.type === "slot") {
            result[node.name] = resolveSlotValue(document, components, value, depth);
        } else if (node.children.length > 0) {
            // Object or object-list — recurse into children using their AST.
            if (node.list && Array.isArray(value)) {
                result[node.name] = value.map(item =>
                    resolveSlotsByAst(document, components, item, node.children, depth)
                );
            } else if (typeof value === "object" && value !== null && !Array.isArray(value)) {
                result[node.name] = resolveSlotsByAst(
                    document,
                    components,
                    value,
                    node.children,
                    depth
                );
            }
        }
    }

    return result;
}

/**
 * Resolve a slot value: a single element ID string, or an array of element ID strings.
 */
function resolveSlotValue(
    document: Document,
    components: Record<string, ComponentManifest>,
    value: any,
    depth: number
): any {
    if (typeof value === "string" && document.elements[value]) {
        const resolved = resolveElement(document, components, value, depth - 1);
        return { elementId: value, ...resolved };
    }

    if (Array.isArray(value)) {
        return value.map(item => resolveSlotValue(document, components, item, depth));
    }

    return value;
}

export function $getElementInputValues(
    document: Document,
    components: Record<string, ComponentManifest>,
    elementId: string | null,
    depth = 0
) {
    if (!elementId) {
        return {};
    }

    return resolveElement(document, components, elementId, depth);
}
