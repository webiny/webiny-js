import { optimize } from "svgo";

/**
 * Turns an imported SVG file into a module that exports `ReactComponent`: a React component
 * that renders the optimized SVG, with props spread onto `<svg>`. The default export (the file
 * URL) comes from `svgUrlLoader`, which runs before this loader.
 *
 * Only the root `<svg>` attributes are converted to React props. The rest of the markup is set
 * as the element's inner HTML, which the browser parses as SVG.
 */

const SVGO_PLUGINS = [
    {
        name: "preset-default",
        params: {
            overrides: {
                // Without `viewBox`, an icon can't be resized with CSS.
                removeViewBox: false
            }
        }
    },
    // Prefixes `id`s with the file name, so two different SVGs on one page don't share an `id`.
    "prefixIds"
];

const ROOT_TAG_REGEX = /^<svg\b([^>]*?)(\/?)>/;
const ATTRIBUTE_REGEX = /([^\s=]+)(?:="([^"]*)")?/g;

const ENTITIES = { "&quot;": '"', "&amp;": "&", "&lt;": "<", "&gt;": ">", "&apos;": "'" };

const decodeEntities = value => {
    return value.replace(/&(?:quot|amp|lt|gt|apos);/g, entity => ENTITIES[entity]);
};

const toCamelCase = value => {
    return value.replace(/[-:]([a-z])/g, (_, letter) => letter.toUpperCase());
};

const toReactPropName = name => {
    if (name === "class") {
        return "className";
    }
    if (name.startsWith("data-") || name.startsWith("aria-")) {
        return name;
    }
    return toCamelCase(name);
};

const toStyleObject = value => {
    const style = {};
    for (const declaration of value.split(";")) {
        const separatorIndex = declaration.indexOf(":");
        if (separatorIndex === -1) {
            continue;
        }
        const property = declaration.slice(0, separatorIndex).trim();
        const propertyValue = declaration.slice(separatorIndex + 1).trim();
        if (!property) {
            continue;
        }
        const key = property.startsWith("--") ? property : toCamelCase(property);
        style[key] = propertyValue;
    }
    return style;
};

const parseSvg = svg => {
    const match = svg.match(ROOT_TAG_REGEX);
    if (!match) {
        throw new Error("The file does not start with an <svg> element.");
    }

    const [rootTag, rawAttributes, selfClosing] = match;

    const attributes = {};
    for (const [, name, rawValue = ""] of rawAttributes.matchAll(ATTRIBUTE_REGEX)) {
        const value = decodeEntities(rawValue);
        const propName = toReactPropName(name);
        attributes[propName] = propName === "style" ? toStyleObject(value) : value;
    }

    let innerHTML = "";
    if (!selfClosing) {
        const closingTagIndex = svg.lastIndexOf("</svg>");
        innerHTML = svg.slice(rootTag.length, closingTagIndex);
    }

    return { attributes, innerHTML };
};

const createSvgModule = ({ svg, defaultExport }) => {
    const { attributes, innerHTML } = parseSvg(svg);

    return `import { createElement } from "react";

const attributes = ${JSON.stringify(attributes)};
const innerHTML = { __html: ${JSON.stringify(innerHTML)} };

export const ReactComponent = ({ children, ...props }) => {
    return createElement("svg", { ...attributes, ...props, dangerouslySetInnerHTML: innerHTML });
};

${defaultExport}
`;
};

export default function svgLoader(contents) {
    this.cacheable();
    const callback = this.async();

    /*
     * When `svgUrlLoader` ran first, `contents` is its output (`export default <url>`), and the
     * SVG itself has to be read from disk.
     */
    const defaultExport = contents.startsWith("export ") ? contents : "";

    const transform = source => {
        const { data: svg } = optimize(source, {
            path: this.resourcePath,
            plugins: SVGO_PLUGINS
        });
        return createSvgModule({ svg, defaultExport });
    };

    if (!defaultExport) {
        const code = transform(contents);
        callback(null, code);
        return;
    }

    this.fs.readFile(this.resourcePath, (error, source) => {
        if (error) {
            callback(error);
            return;
        }
        let code;
        try {
            const svg = String(source);
            code = transform(svg);
        } catch (transformError) {
            callback(transformError);
            return;
        }
        callback(null, code);
    });
}
