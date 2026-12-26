import { RegisterExtensionPlugin } from "@webiny/handler";
import type { Container } from "@webiny/di";

/** Applies the storage-operations presets' DI extensions to a request container. */
export function processLegacyPlugins(container: Container, plugins: unknown[]): void {
    const flat = [plugins].flat(Infinity as 1);

    for (const plugin of flat) {
        if (plugin instanceof RegisterExtensionPlugin) {
            plugin.apply({ container } as never);
        }
    }
}
