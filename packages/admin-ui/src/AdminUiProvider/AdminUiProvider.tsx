import React, { useCallback } from "react";
import { useEffect } from "react";
import { useMemo } from "react";
import { useRef } from "react";
import { Toast } from "~/Toast/index.js";
import { Tooltip } from "~/Tooltip/index.js";
import { type LinkComponent } from "~/index.js";
import { DefaultLinkComponent } from "~/index.js";
import type { FileUrlFormatter } from "./FileUrlFormatter.js";

export type CompileMarkdown = (markdown: React.ReactNode) => React.ReactNode;

export interface AdminUiContextValue {
    linkComponent: LinkComponent;
    compileMarkdown: CompileMarkdown;
    fileUrlFormatter: FileUrlFormatter;
}

const passthrough = (markdown: string) => markdown;

const passthroughFileUrlFormatter: FileUrlFormatter = {
    format(_url: URL): void {
        // passthrough — no-op
    }
};

export const AdminUiContext = React.createContext<AdminUiContextValue | undefined>(undefined);

interface MarkdownCompiler {
    (markdown: string): React.ReactNode;
}

export interface AdminUiProviderProps {
    linkComponent?: LinkComponent;
    markdownCompiler?: MarkdownCompiler;
    fileUrlFormatter?: FileUrlFormatter;
    children: React.ReactNode;
}

export const AdminUiProvider = ({ children, ...props }: AdminUiProviderProps) => {
    const linkComponent = props.linkComponent ?? DefaultLinkComponent;
    const markdownCompiler = props.markdownCompiler ?? passthrough;
    const fileUrlFormatter = props.fileUrlFormatter ?? passthroughFileUrlFormatter;

    // Cache to store compiled markdown results
    const cacheRef = useRef(new Map<string, React.ReactNode>());

    // Clear cache when markdownCompiler changes
    useEffect(() => {
        cacheRef.current.clear();
    }, [markdownCompiler]);

    const compileMarkdown = useCallback(
        (markdown: React.ReactNode) => {
            if (!markdownCompiler) {
                return markdown;
            }

            if (React.isValidElement(markdown)) {
                return markdown;
            }

            if (typeof markdown === "string") {
                // Check cache first
                const cached = cacheRef.current.get(markdown);
                if (cached !== undefined) {
                    return cached;
                }

                // Compile and cache
                const compiled = markdownCompiler(markdown);
                cacheRef.current.set(markdown, compiled);
                return compiled;
            }

            return markdown;
        },
        [markdownCompiler]
    );

    const contextValue = useMemo(
        () => ({ linkComponent, compileMarkdown, fileUrlFormatter }),
        [linkComponent, compileMarkdown, fileUrlFormatter]
    );

    return (
        <AdminUiContext.Provider value={contextValue}>
            <Tooltip.Provider>{children}</Tooltip.Provider>
            <Toast.Provider />
        </AdminUiContext.Provider>
    );
};

export const useAdminUi = () => {
    const context = React.useContext(AdminUiContext);
    if (!context) {
        throw new Error("AdminUiProvider is missing from the component tree.");
    }
    return context;
};
