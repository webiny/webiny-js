import React, { createContext, useContext, useMemo } from "react";
import type { Container } from "@webiny/di";
import { useContainer } from "@webiny/app";
import { createReactiveComponent } from "@webiny/app-admin";
import { FormFieldWrapper } from "@webiny/app-admin/features/formModel/createFieldRenderer.js";
import type { IFieldVM } from "@webiny/app-admin/features/formModel/abstractions.js";
import type { EntryDiffKind } from "~/domain/contentEntry/diff/index.js";
import { findFieldChange } from "./findFieldChange.js";

interface ICompareHighlightContext {
    changes: ReadonlyMap<string, EntryDiffKind>;
    /** The container of the form the changes belong to. */
    container: Container;
}

const CompareHighlightContext = createContext<ICompareHighlightContext | null>(null);

interface CompareHighlightProviderProps {
    /** The changed paths of the form rendered inside. `null` or empty marks nothing. */
    changes: ReadonlyMap<string, EntryDiffKind> | null | undefined;
    children: React.ReactNode;
}

/**
 * Marks the changed fields of the form rendered inside it. A form rendered in another DI
 * container, like the drawer that edits a referenced entry, is a different entry and stays
 * unmarked.
 */
export const CompareHighlightProvider = ({ changes, children }: CompareHighlightProviderProps) => {
    const container = useContainer();
    const value = useMemo(() => {
        if (!changes || changes.size === 0) {
            return null;
        }
        return { changes, container };
    }, [changes, container]);

    return (
        <CompareHighlightContext.Provider value={value}>
            {children}
        </CompareHighlightContext.Provider>
    );
};

interface WrapperProps {
    field: IFieldVM;
    children?: React.ReactNode;
}

export const CompareFieldHighlight = FormFieldWrapper.createDecorator(Original => {
    return createReactiveComponent(function CompareFieldHighlightWrapper(props: WrapperProps) {
        const context = useContext(CompareHighlightContext);
        const container = useContainer();

        if (!context || context.container !== container) {
            return <Original {...props} />;
        }

        const change = findFieldChange(context.changes, props.field.scopedName);
        if (!change) {
            return <Original {...props} />;
        }

        return (
            <div className={"relative"} data-compare-change={change}>
                <div
                    aria-hidden={true}
                    className={
                        "absolute top-0 bottom-0 left-[-12px] w-[3px] rounded-full bg-warning"
                    }
                />
                <Original {...props} />
            </div>
        );
    });
});
