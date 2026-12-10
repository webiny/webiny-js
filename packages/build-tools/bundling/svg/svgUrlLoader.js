import path from "path";
import { createHash } from "crypto";

/**
 * Exports the URL of an SVG file as the module's default export.
 *
 * Files up to `limit` bytes are inlined as a data URI. Larger files are emitted under `name`,
 * which supports `[name]`, `[ext]`, `[hash]` and `[contenthash]` (optionally with a length,
 * for example `[contenthash:8]`).
 *
 * `publicPath` is set by rslib for package builds. It marks the URL so rslib can replace it
 * with an import of the emitted file.
 */

const DEFAULT_NAME = "static/svg/[name].[contenthash:8].svg";

const HASH_PLACEHOLDER_REGEX = /\[(?:hash|contenthash)(?::(\d+))?]/gi;

const interpolateName = (template, { resourcePath, content }) => {
    const extension = path.extname(resourcePath);
    const name = path.basename(resourcePath, extension);
    const ext = extension.slice(1);
    const hash = createHash("sha256").update(content).digest("hex");

    const getHash = (_, length) => {
        const hashLength = Number(length) || 20;
        return hash.slice(0, hashLength);
    };

    return template
        .replace(/\[name]/g, name)
        .replace(/\[ext]/g, ext)
        .replace(HASH_PLACEHOLDER_REGEX, getHash);
};

const getPublicPathCode = (publicPath, filename) => {
    if (typeof publicPath === "function") {
        const url = publicPath(filename);
        return JSON.stringify(url);
    }
    if (typeof publicPath === "string") {
        const base = publicPath.endsWith("/") ? publicPath : `${publicPath}/`;
        return JSON.stringify(`${base}${filename}`);
    }
    return `__webpack_public_path__ + ${JSON.stringify(filename)}`;
};

export default function svgUrlLoader(content) {
    const { limit = 0, name, publicPath } = this.getOptions();

    if (content.length <= limit) {
        const dataUri = `data:image/svg+xml;base64,${content.toString("base64")}`;
        return `export default ${JSON.stringify(dataUri)};`;
    }

    const template = typeof name === "string" ? name : DEFAULT_NAME;
    const filename = interpolateName(template, { resourcePath: this.resourcePath, content });

    const sourceFilename = path.relative(this.rootContext, this.resourcePath).replace(/\\/g, "/");
    const immutable = /\[(?:hash|contenthash)/i.test(template);
    this.emitFile(filename, content, undefined, { sourceFilename, immutable });

    const publicPathCode = getPublicPathCode(publicPath, filename);
    return `export default ${publicPathCode};`;
}

/**
 * Receive the file as a Buffer, so the data URI is real base64. Rspack reads `raw` from the
 * module's exports, so it must be a named export: a `raw` property on the function is ignored.
 */
export const raw = true;
