import type { JsonPatchOperation } from "~/jsonPatch.js";
import type { Document } from "~/types.js";
import type { DocumentElementBindings } from "~/types.js";

export interface IBindingsUpdater {
    applyToDocument(document: Document): void;
    createJsonPatch(bindings: DocumentElementBindings): JsonPatchOperation[];
}
