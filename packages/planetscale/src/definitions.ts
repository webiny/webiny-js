import type { ExtensionDefinitionModel } from "@webiny/project/extensions/index.js";
import { PlanetScale } from "./PlanetScale.js";

/*
 * Registers `<Infra.PlanetScale />` with the project SDK, which only knows the definitions it is
 * given. Without this, the SDK skips the extension when it reads the config, so the deploy's own
 * Pulumi and checks find no PlanetScale settings and connect the functions to nothing.
 */
export default [PlanetScale.def] as unknown as ExtensionDefinitionModel<any>[];
