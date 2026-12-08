import { createConfigurableComponent } from "@webiny/react-properties";
import type { ElementConfig } from "./Element.js";
import { Element } from "./Element.js";
import { TopBar } from "./TopBar/TopBar.js";
import { Layout } from "./Layout.js";
import { Content } from "./Content/Content.js";
import { Toolbar } from "./Toolbar/Toolbar.js";
import { Sidebar } from "./Sidebar/Sidebar.js";
import { Panels } from "./Panels/Panels.js";
import type { PanelConfig } from "./Panels/types.js";
import { Elements } from "./Elements.js";
import { OnActiveElement } from "./OnActiveElement.js";
import { NoActiveElement } from "./NoActiveElement.js";
import { ElementProperties } from "./ElementProperty.js";
import { ElementProperty } from "./ElementProperty.js";
import { ElementAction } from "./ElementAction.js";
import { ElementActions } from "./ElementAction.js";
import type { ElementInputConfig } from "./ElementInput.js";
import { ElementInput } from "./ElementInput.js";
import { IsNotReadOnly } from "~/BaseEditor/config/IsNotReadOnly.js";
import { IsReadOnly } from "~/BaseEditor/config/IsReadOnly.js";
import { ElementOverlay } from "./ElementOverlay.js";

export interface EditorConfig {
    elements: ElementConfig[];
    inputRenderers: ElementInputConfig[];
    panels: PanelConfig[];
}

const base = createConfigurableComponent<EditorConfig>("DocumentEditor");

export const EditorConfigComponents = {
    /**
     * Components to configure editor UI.
     */
    Ui: {
        Element,
        Elements,
        Layout,
        Content,
        TopBar,
        Toolbar,
        Sidebar,
        /**
         * Panels beside the canvas, on either side. Each is open or collapsed to a strip on its own.
         */
        Panels,
        IsReadOnly,
        IsNotReadOnly,
        OnActiveElement,
        NoActiveElement
    },
    ElementInput,
    /**
     * Define a new element property.
     */
    ElementProperty,
    /**
     * Render element properties for the given group.
     */
    ElementProperties,
    /**
     * Define an element action.
     */
    ElementAction,
    /**
     * Render all element actions.
     */
    ElementActions,
    /**
     * Customize ElementOverlay
     */
    ElementOverlay,
    /**
     * Access full editor config. WARNING: very low-level, we don't recommend using this directly!
     */
    useEditorConfig
};

export const EditorConfig = Object.assign(base.Config, EditorConfigComponents);

export const EditorWithConfig = Object.assign(base.WithConfig, { displayName: "EditorWithConfig" });

export function useEditorConfig<TConfig = EditorConfig>() {
    const { elements, inputRenderers, ...rest } = base.useConfig<TConfig & EditorConfig>();

    return {
        elements: elements || [],
        inputRenderers: inputRenderers || [],
        ...rest
    };
}
