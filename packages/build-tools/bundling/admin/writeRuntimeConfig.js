import fs from "fs";
import path from "path";
import { getRuntimeConfig } from "./getRuntimeConfig.js";
import { RUNTIME_CONFIG_PATH } from "./getRuntimeConfig.js";

/**
 * Writes `config.json` into the build output, from the build's own env. Every host serves it as
 * it is, S3 and standalone `serve` alike. To point a build at another environment, replace the
 * file; the bundle doesn't change.
 */
export const writeRuntimeConfig = ({ outputFolder }) => {
    const filePath = path.join(outputFolder, RUNTIME_CONFIG_PATH);
    const config = getRuntimeConfig();
    const json = JSON.stringify(config, null, 4);

    fs.writeFileSync(filePath, json);
};
