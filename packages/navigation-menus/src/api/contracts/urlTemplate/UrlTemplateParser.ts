import type { UrlTemplatePlaceholder } from "./types.js";
import { UrlTemplateDate } from "./UrlTemplateDate.js";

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

/** Splits a URL template into literal text and `{key}`, `{key:date}` and `{key:date:FORMAT}` placeholders. */
export class UrlTemplateParser {
    private static readonly MAX_LENGTH = 500;
    private static readonly DEFAULT_DATE_FORMAT = "YYYY-MM-DD";
    private static readonly SEPARATORS = ["-", "_", "."];

    static parse(template: string): ParsedUrlTemplate {
        const parts: UrlTemplatePart[] = [];
        const errors: string[] = [];

        if (template.length > UrlTemplateParser.MAX_LENGTH) {
            return {
                parts,
                errors: [
                    `The template must be at most ${UrlTemplateParser.MAX_LENGTH} characters long.`
                ]
            };
        }
        if (UrlTemplateParser.hasForbiddenCharacter(template)) {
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
            const placeholder = UrlTemplateParser.parsePlaceholder(body, errors);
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

    private static isLetter(c: string): boolean {
        return (c >= "a" && c <= "z") || (c >= "A" && c <= "Z");
    }

    private static isDigit(c: string): boolean {
        return c >= "0" && c <= "9";
    }

    private static isWordChar(c: string): boolean {
        return UrlTemplateParser.isLetter(c) || UrlTemplateParser.isDigit(c) || c === "_";
    }

    private static isValidKey(key: string): boolean {
        if (!key || !UrlTemplateParser.isLetter(key[0])) {
            return false;
        }
        return key
            .split(".")
            .every(
                segment =>
                    segment !== "" &&
                    Array.from(segment).every(char => UrlTemplateParser.isWordChar(char))
            );
    }

    private static isValidFormat(format: string): boolean {
        let index = 0;
        let expectToken = true;
        while (index < format.length) {
            if (expectToken) {
                const token = UrlTemplateDate.TOKENS.find(t => format.startsWith(t, index));
                if (!token) {
                    return false;
                }
                index += token.length;
                expectToken = false;
                continue;
            }
            if (UrlTemplateParser.SEPARATORS.includes(format[index])) {
                index += 1;
                expectToken = true;
                continue;
            }
            // Tokens may follow each other directly (YYYYMM).
            expectToken = true;
        }
        return !expectToken;
    }

    private static hasForbiddenCharacter(template: string): boolean {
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

    private static parsePlaceholder(
        body: string,
        errors: string[]
    ): UrlTemplatePlaceholder | undefined {
        const pieces = body.split(":");
        const key = pieces[0];
        if (!UrlTemplateParser.isValidKey(key)) {
            errors.push(`Invalid placeholder key "${key}".`);
            return undefined;
        }
        if (pieces.length === 1) {
            return { key };
        }
        if (pieces[1] !== "date" || pieces.length > 3) {
            errors.push(
                `Invalid placeholder "{${body}}". Use {key}, {key:date} or {key:date:FORMAT}.`
            );
            return undefined;
        }
        if (pieces.length === 2) {
            return { key, format: UrlTemplateParser.DEFAULT_DATE_FORMAT };
        }
        if (!UrlTemplateParser.isValidFormat(pieces[2])) {
            errors.push(
                `Invalid date format "${pieces[2]}". Use YYYY, MM, DD and HH, optionally separated by -, _ or .`
            );
            return undefined;
        }
        return { key, format: pieces[2] };
    }
}
