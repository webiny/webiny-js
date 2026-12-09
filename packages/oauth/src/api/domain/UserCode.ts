import crypto from "node:crypto";

/*
 * Device login user codes (RFC 8628 §6.1): 8 letters from 20 consonants, shown as `BDFG-HJKL`.
 * No vowels, so a code never spells a word, and no letters that read like digits. 20^8 is about
 * 2.6e10 codes, against a handful pending at any time for 10 minutes each.
 */
export class UserCode {
    static readonly ALPHABET = "BCDFGHJKLMNPQRSTVWXZ";
    static readonly LENGTH = 8;

    // Normalized: upper case, no separator.
    private constructor(private readonly code: string) {}

    /** A new, random user code. */
    static generate(): UserCode {
        let code = "";
        for (let i = 0; i < UserCode.LENGTH; i++) {
            code += UserCode.ALPHABET[crypto.randomInt(UserCode.ALPHABET.length)];
        }
        return new UserCode(code);
    }

    /** A code as the user typed it, in any form (`bdfg-hjkl`, `BDFGHJKL`). `null` when it can't be one. */
    static parse(input: string): UserCode | null {
        const normalized = input.toUpperCase().replace(/[^A-Z]/g, "");
        if (normalized.length !== UserCode.LENGTH) {
            return null;
        }
        for (const char of normalized) {
            if (!UserCode.ALPHABET.includes(char)) {
                return null;
            }
        }
        return new UserCode(normalized);
    }

    /** A code as storage holds it: already normalized. */
    static fromStored(code: string): UserCode {
        return new UserCode(code);
    }

    /** How the code is shown: `BDFG-HJKL`. */
    toDisplay(): string {
        const half = UserCode.LENGTH / 2;
        return `${this.code.slice(0, half)}-${this.code.slice(half)}`;
    }

    /** How the code is stored and looked up: upper case, letters only. */
    toString(): string {
        return this.code;
    }
}
