import type { Container } from "@webiny/di";
import { type IProjectModel } from "~/abstractions/models/index.js";
import { ExtensionSrcResolver } from "./ExtensionSrcResolver.js";

export interface ISrcExtension {
    params: { src: string };
}

/**
 * Imports the module each extension's `src` points to and registers its default export in the
 * container, as a singleton. Used for config extensions whose job is to name an implementation,
 * such as the build, watch and deploy hooks.
 *
 * Each implementation is registered once, however many extensions name it: a package whose
 * components may be rendered more than once (e.g. one per storage) renders its hooks with each, and
 * every hook reads all of the package's declarations itself, so it must run once.
 */
export const registerSrcExtensions = async (
    container: Container,
    extensions: ISrcExtension[],
    project: IProjectModel
) => {
    const registered = new Set<unknown>();
    for (const extension of extensions) {
        const implementation = await ExtensionSrcResolver.importFromPath(
            extension.params.src,
            project
        );
        if (registered.has(implementation)) {
            continue;
        }
        registered.add(implementation);
        container.register(implementation).inSingletonScope();
    }
};
