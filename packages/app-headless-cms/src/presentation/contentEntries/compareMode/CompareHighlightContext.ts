import { createContext } from "react";
import { useContext } from "react";
import { useContainer } from "@webiny/app";
import type { Container } from "@webiny/di";
import type { EntryDiff } from "~/domain/contentEntry/diff/index.js";
import type { EntryDiffSide } from "~/domain/contentEntry/diff/index.js";

export interface ICompareHighlightContext {
    diff: EntryDiff;
    /** Which revision the form inside shows. */
    side: EntryDiffSide;
    /** The container of that form. */
    container: Container;
    /** The field of the change last gone to. It gets an outline. */
    activePath: string | null;
    /** True when only the changed fields, and the containers above them, are shown. */
    changedOnly: boolean;
    /** The baseline revision, as "v1". */
    baselineLabel: string;
    /** True when the change at the field is marked as viewed. It gets a grey bar. */
    isViewedAt: (path: string) => boolean;
    /** The key a field or list item of this side lines up at with the other side. */
    anchorKey: (path: string) => string;
    /** The values of each side, as the forms have them now. */
    values: (side: EntryDiffSide) => Record<string, unknown>;
}

export const CompareHighlightContext = createContext<ICompareHighlightContext | null>(null);

/**
 * The changes to mark in the form being rendered, or `null` when there are none to mark there:
 * compare mode is off, or the form is in another DI container, like a referenced entry's drawer.
 */
export const useCompareHighlight = (): ICompareHighlightContext | null => {
    const context = useContext(CompareHighlightContext);
    const container = useContainer();
    if (!context || context.container !== container) {
        return null;
    }
    return context;
};
