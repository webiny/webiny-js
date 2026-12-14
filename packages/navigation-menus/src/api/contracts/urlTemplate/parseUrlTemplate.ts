import type { UrlTemplatePlaceholder } from "./types.js";

export const MAX_URL_TEMPLATE_LENGTH = 500;
export const DEFAULT_DATE_FORMAT = "YYYY-MM-DD";

export interface UrlTemplateLiteralPart {
    type: "literal";
    text: string;
}

export interface UrlTemplatePlaceholderPart {
    type: "placeholder";
    placeholder: UrlTemplatePlaceholder;
}

export type UrlTemplatePart = UrlTemplateLiteralPart | UrlTemplatePlaceholderPart;

export interface ParsedUrlTemplate {
    parts: UrlTemplatePart[];
    errors: string[];
}

const TOKENS = ["YYYY", "MM", "DD", "HH"];
const SEPARATORS = ["-", "_", "."];

function isLetter(c: string): boolean {
    return (c >= "a" && c <= "z") || (c >= "A" && c <= "Z");
}

function isDigit(c: string): boolean {
    return c >= "0" && c <= "9";
}

function isWordChar(c: string): boolean {
    return isLetter(c) || isDigit(c) || c === "_";
}

function isValidKey(key: string): boolean {
    if (!key || !isLetter(key[0])) {
        return false;
    }
    return key.split(".").every(segment => segment !== "" && Array.from(segment).every(isWordChar));
}

function isValidFormat(format: string): boolean {
    let index = 0;
    let expectToken = true;
    while (index < format.length) {
        if (expectToken) {
            const token = TOKENS.find(t => format.startsWith(t, index));
            if (!token) {
                return false;
            }
            index += token.length;
            expectToken = false;
            continue;
        }
        if (SEPARATORS.includes(format[index])) {
            index += 1;
            expectToken = true;
            continue;
        }
        // Tokens may follow each other directly (YYYYMM).
        expectToken = true;
    }
    return !expectToken;
}

function hasForbiddenCharacter(template: string): boolean {
    for (const char of template) {
        const code = char.codePointAt(0);
        if (code === undefined) {
            continue;
        }
        if (code <= 0x20 || code === 0x7f || (code >= 0x80 && code <= 0x9f)) {
            return true;
        }
        if (/\s/.test(char)) {
            return true;
        }
    }
    return false;
}

function parsePlaceholder(body: string, errors: string[]): UrlTemplatePlaceholder | undefined {
    const pieces = body.split(":");
    const key = pieces[0];
    if (!isValidKey(key)) {
        errors.push(`Invalid placeholder key "${key}".`);
        return undefined;
    }
    if (pieces.length === 1) {
        return { key };
    }
    if (pieces[1] !== "date" || pieces.length > 3) {
        errors.push(`Invalid placeholder "{${body}}". Use {key}, {key:date} or {key:date:FORMAT}.`);
        return undefined;
    }
    if (pieces.length === 2) {
        return { key, format: DEFAULT_DATE_FORMAT };
    }
    if (!isValidFormat(pieces[2])) {
        errors.push(
            `Invalid date format "${pieces[2]}". Use YYYY, MM, DD and HH, optionally separated by -, _ or .`
        );
        return undefined;
    }
    return { key, format: pieces[2] };
}

export function parseUrlTemplate(template: string): ParsedUrlTemplate {
    const parts: UrlTemplatePart[] = [];
    const errors: string[] = [];

    if (template.length > MAX_URL_TEMPLATE_LENGTH) {
        return {
            parts,
            errors: [`The template must be at most ${MAX_URL_TEMPLATE_LENGTH} characters long.`]
        };
    }
    if (hasForbiddenCharacter(template)) {
        return {
            parts,
            errors: ["The template must not contain whitespace or control characters."]
        };
    }

    let literal = "";
    let index = 0;
    while (index < template.length) {
        const char = template[index];
        if (char === "}") {
            errors.push("Unmatched } in the template.");
            return { parts, errors };
        }
        if (char !== "{") {
            literal += char;
            index += 1;
            continue;
        }
        const end = template.indexOf("}", index + 1);
        const body = end === -1 ? "" : template.slice(index + 1, end);
        if (end === -1 || body.includes("{")) {
            errors.push("Unmatched { in the template.");
            return { parts, errors };
        }
        if (literal) {
            parts.push({ type: "literal", text: literal });
            literal = "";
        }
        const placeholder = parsePlaceholder(body, errors);
        if (placeholder) {
            parts.push({ type: "placeholder", placeholder });
        }
        index = end + 1;
    }
    if (literal) {
        parts.push({ type: "literal", text: literal });
    }
    return { parts, errors };
}
