import { RegisterExtensionPlugin } from "@webiny/handler";
import type { Context } from "@webiny/handler/types.js";
import type { Container } from "@webiny/di";

export function processLegacyPlugins(container: Container, plugins: unknown[]): void {
    const flat = [plugins].flat(Infinity as 1);
    for (const plugin of flat) {
        if (plugin instanceof RegisterExtensionPlugin) {
            const context = { container } as unknown as Context;
            plugin.apply(context);
        }
    }
}
