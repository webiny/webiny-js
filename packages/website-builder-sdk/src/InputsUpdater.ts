import { jsonPatch } from "~/jsonPatch.js";
import set from "lodash/set.js";
import type { Document } from "./types.js";
import type { DocumentElementBindings } from "./types.js";
import type { IBindingsUpdater } from "./IBindingsUpdater.js";
import type { ElementInputsBindings } from "./InputBindingsProcessor.js";
import type { IDocumentOperation } from "~/documentOperations/index.js";

export class InputsUpdater implements IBindingsUpdater {
    private readonly bindings: ElementInputsBindings;
    private operations: IDocumentOperation[];
    private elementId: string;

    constructor(
        elementId: string,
        bindings: ElementInputsBindings,
        operations: IDocumentOperation[]
    ) {
        this.elementId = elementId;
        this.operations = operations;
        this.bindings = bindings;
    }

    applyToDocument(document: Document) {
        // An element can be stored without bindings (e.g., a layout's main content area).
        document.bindings[this.elementId] ??= {};
        document.bindings[this.elementId].inputs = structuredClone(this.bindings.inputs);

        if (this.bindings.overrides) {
            for (const [bp, overrides] of Object.entries(this.bindings.overrides)) {
                if (overrides.inputs) {
                    set(
                        document.bindings,
                        `${this.elementId}.overrides.${bp}.inputs`,
                        structuredClone(this.bindings.overrides[bp].inputs)
                    );
                }
            }
        }

        this.operations.forEach(operation => operation.apply(document));
    }

    createJsonPatch(bindings: DocumentElementBindings) {
        const toCompare: Partial<DocumentElementBindings> = { ...this.bindings };
        if (Object.keys(toCompare.overrides ?? {}).length === 0) {
            delete toCompare.overrides;
        }

        const ignore = ["/styles", "/overrides/styles", "/metadata"];

        return jsonPatch.compare(bindings, toCompare).filter(op => {
            return !ignore.some(prefix => op.path.startsWith(prefix));
        });
    }
}
