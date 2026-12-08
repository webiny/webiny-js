import { toJS } from "mobx";
import type { Editor } from "../Editor.js";
import { BindingsProcessor } from "@webiny/website-builder-sdk";
import { ComponentManifestToAstConverter } from "@webiny/website-builder-sdk";
import { ElementFactory } from "@webiny/website-builder-sdk";
import { InputsBindingsProcessor } from "@webiny/website-builder-sdk";
import { executeOnChange } from "./executeOnChange.js";
import { applyAncestorUpdates } from "./executeOnChange.js";
import { $getEditableElement } from "./$getEditableElement.js";

/**
 * Programmatically update an element's inputs using a callback-based API.
 * The updater receives a deep object representation of the element's inputs
 * which can be mutated in place.
 */
export function $updateElementInputs(
    editor: Editor,
    elementId: string,
    updater: (inputs: Record<string, any>) => void
): void {
    const document = editor.getDocumentState().read();
    const editorState = editor.getEditorState().read();
    const components = editorState.components;

    const element = $getEditableElement(document, elementId);
    if (!element) {
        return;
    }

    const manifest = components[element.component.name];
    if (!manifest) {
        return;
    }

    const breakpointNames = editorState.viewport.breakpoints.map(bp => bp.name);
    const baseBreakpoint = breakpointNames[0];
    const inputsAst = ComponentManifestToAstConverter.convert(manifest.inputs ?? []);
    const rawBindings = toJS(document.bindings[elementId]) ?? {};
    const elementFactory = new ElementFactory(components);

    const bindingsProcessor = new BindingsProcessor(breakpointNames);
    const resolvedBindings = bindingsProcessor.getBindings(rawBindings, baseBreakpoint);

    const inputsProcessor = new InputsBindingsProcessor(
        elementId,
        inputsAst,
        breakpointNames,
        rawBindings,
        elementFactory
    );

    const deepInputs = inputsProcessor.toDeepInputs(resolvedBindings.inputs);

    updater(deepInputs);

    // Run manifest.onChange + onDescendantChange on ancestors
    const ancestorUpdates = executeOnChange({
        editor,
        elementId,
        deepInputs,
        action: "update",
        breakpointNames,
        baseBreakpoint,
        elementFactory
    });

    const inputsUpdater = inputsProcessor.createUpdate(deepInputs, baseBreakpoint);

    editor.updateDocument(doc => {
        inputsUpdater.applyToDocument(doc);
        applyAncestorUpdates(doc, ancestorUpdates, breakpointNames, baseBreakpoint, elementFactory);
    });
}
