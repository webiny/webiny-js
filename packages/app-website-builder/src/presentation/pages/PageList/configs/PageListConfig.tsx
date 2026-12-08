import React, { useMemo } from "react";
import { createConfigurableComponent } from "@webiny/react-properties";
import { Browser } from "./Browser/index.js";
import { type BrowserConfig } from "./Browser/index.js";
import { type AcoConfig } from "@webiny/app-aco";
import { useAcoConfig } from "@webiny/app-aco";

const base = createConfigurableComponent<PageListConfig>("WbPageList");

const ScopedPublicPageListConfig = ({ children }: { children: React.ReactNode }) => {
    return <base.Config priority={"secondary"}>{children}</base.Config>;
};

ScopedPublicPageListConfig.displayName = "WbPageListConfig";

const ScopedInternalPageListConfig = ({ children }: { children: React.ReactNode }) => {
    return <base.Config priority={"primary"}>{children}</base.Config>;
};

ScopedInternalPageListConfig.displayName = "WbPageListConfig";

export const PageListConfig = Object.assign(ScopedPublicPageListConfig, { Browser });
export const InternalPageListConfig = Object.assign(ScopedInternalPageListConfig, {
    Browser
});
export const PageListWithConfig = base.WithConfig;

interface PageListConfig extends AcoConfig {
    browser: BrowserConfig;
}

export function usePageListConfig() {
    const config = base.useConfig();
    const acoConfig = useAcoConfig(config ?? {});

    const browser = config.browser || {};

    return useMemo(
        () => ({
            browser: {
                ...acoConfig,
                ...browser,
                bulkActions: [...(browser.bulkActions || [])],
                filters: [...(browser.filters || [])],
                filtersToWhere: [...(browser.filtersToWhere || [])],
                sidebarFooter: [...(browser.sidebarFooter || [])]
            }
        }),
        [config]
    );
}
