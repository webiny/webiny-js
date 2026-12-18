import { createContext } from "react";
import { useContext } from "react";
import { useState } from "react";
import type { IFieldVM } from "./abstractions.js";

/**
 * Which collapsible part of a field: the accordion of an object, the container of a dynamic zone,
 * the template of a single dynamic zone, or an item of a list.
 */
export interface IOpenStateKey {
    /** A part without a field keeps its own state. */
    field?: IFieldVM;
    part: "object" | "container" | "template" | "item";
    /** For `item`: the item's index in the list. */
    index?: number;
}

export interface IFormOpenState {
    /** `undefined` while nobody opened or closed it: it keeps its default. */
    get(key: IOpenStateKey): boolean | undefined;
    set(key: IOpenStateKey, open: boolean): void;
}

/**
 * Lets an app decide which collapsible parts of a form are open, like a view that shows two
 * revisions of a form and opens a part on both sides at once. Without it, each part keeps its own
 * state. The renderers that read it are observers, so a MobX backed state re-renders them.
 */
export const FormOpenStateContext = createContext<IFormOpenState | null>(null);

/** The open state of a collapsible part of a field, like `useState`. */
export const useOpenState = (
    key: IOpenStateKey,
    defaultOpen: boolean
): [boolean, (open: boolean) => void] => {
    const state = useContext(FormOpenStateContext);
    const [local, setLocal] = useState(defaultOpen);
    if (!state || !key.field) {
        return [local, setLocal];
    }
    return [state.get(key) ?? defaultOpen, open => state.set(key, open)];
};
