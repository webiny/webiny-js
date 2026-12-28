import path from "node:path";
import { CACHE_FOLDER_PATH } from "./constants";
import type { Package } from "./types";

export function getStoredHashPath(pkg: Package): string {
    return path.join(CACHE_FOLDER_PATH, `${pkg.packageJson.name}.hash`);
}
