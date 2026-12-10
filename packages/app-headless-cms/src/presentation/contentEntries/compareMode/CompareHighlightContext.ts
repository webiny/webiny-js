import { createContext } from "react";
import type { Container } from "@webiny/di";
import type { EntryDiff } from "~/domain/contentEntry/diff/index.js";
import type { EntryDiffSide } from "~/domain/contentEntry/diff/index.js";

export interface ICompareHighlightContext {
    diff: EntryDiff;
    /** Which revision the form inside shows. */
    side: EntryDiffSide;
    /** The container of that form. */
    container: Container;
    /** The field the changes panel last went to. It gets an outline. */
    activePath: string | null;
}

export const CompareHighlightContext = createContext<ICompareHighlightContext | null>(null);
