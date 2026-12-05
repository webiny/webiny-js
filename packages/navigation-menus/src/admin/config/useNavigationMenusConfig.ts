import { useMemo } from "react";
import { base } from "./NavigationMenusConfig.js";
import type { NavigationMenusConfigData } from "./types.js";

export function useNavigationMenusConfig(): NavigationMenusConfigData {
    const config = base.useConfig();

    return useMemo(
        () => ({
            nodeTypes: [...(config.nodeTypes || [])],
            settingsFields: [...(config.settingsFields || [])]
        }),
        [config]
    );
}
