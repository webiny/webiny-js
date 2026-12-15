import React from "react";
import { useMemo } from "react";
import { useContainer } from "@webiny/app";
import type { EntryDiff } from "~/domain/contentEntry/diff/index.js";
import type { EntryDiffSide } from "~/domain/contentEntry/diff/index.js";
import { CompareHighlightContext } from "./CompareHighlightContext.js";
import { anchorKey } from "./align/alignment.js";

interface CompareHighlightProviderProps {
    diff: EntryDiff;
    side: EntryDiffSide;
    /** The values of each side, read when they are needed so they are always the latest. */
    values: (side: EntryDiffSide) => Record<string, unknown>;
    activePath?: string | null;
    changedOnly?: boolean;
    baselineLabel?: string;
    children: React.ReactNode;
}

/**
 * Marks the changed fields of the form rendered inside it, as one side of compare mode. A form
 * rendered in another DI container, like the drawer that edits a referenced entry, is a different
 * entry and stays unmarked.
 */
export const CompareHighlightProvider = ({
    diff,
    side,
    values,
    activePath = null,
    changedOnly = false,
    baselineLabel = "",
    children
}: CompareHighlightProviderProps) => {
    const container = useContainer();
    const value = useMemo(() => {
        return {
            diff,
            side,
            container,
            activePath,
            changedOnly,
            baselineLabel,
            anchorKey: (path: string) => anchorKey(values(side), path),
            values
        };
    }, [diff, side, container, activePath, changedOnly, baselineLabel, values]);

    return (
        <CompareHighlightContext.Provider value={value}>
            {children}
        </CompareHighlightContext.Provider>
    );
};
