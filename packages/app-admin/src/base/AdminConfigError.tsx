import React from "react";

interface AdminConfigErrorProps {
    error: string | undefined;
    onRetry: () => void;
}

/**
 * Shown instead of the admin when `config.json` can't be loaded. Plain markup on purpose: it
 * renders before the UI providers, which need the container the file would have configured.
 */
export const AdminConfigError = ({ error, onRetry }: AdminConfigErrorProps) => {
    return (
        <div className="max-w-[560px] mx-auto mt-[80px] font-sans">
            <h1 className="text-xl mb-md">The Admin app could not load its configuration</h1>
            <p className="mb-md">
                {error} The file <code>config.json</code> has to be served next to{" "}
                <code>index.html</code>.
            </p>
            <button className="underline" onClick={onRetry}>
                Retry
            </button>
        </div>
    );
};
