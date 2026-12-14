import fs from "fs";
import path from "path";
import { getRuntimeConfig } from "./getRuntimeConfig.js";
import { RUNTIME_CONFIG_PATH } from "./getRuntimeConfig.js";

/**
 * Writes `config.json` into the build output, from the build's own env. Whatever serves the build
 * can replace it with another environment's values without rebuilding: standalone `serve` does
 * this from its own env.
 */
export const writeRuntimeConfig = ({ outputFolder }) => {
    const filePath = path.join(outputFolder, RUNTIME_CONFIG_PATH);
    const config = getRuntimeConfig();
    const json = JSON.stringify(config, null, 4);

    fs.writeFileSync(filePath, json);
};
