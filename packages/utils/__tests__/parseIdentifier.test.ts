import { describe } from "vitest";
import { test } from "vitest";
import { expect } from "vitest";
import { parseIdentifier } from "~/parseIdentifier";
import { ParseIdentifierResult } from "~/parseIdentifier";

type Input = [string, ParseIdentifierResult];

describe("parse identifier", () => {
    const inputs: Input[] = [
        [
            "aaaaa",
            {
                id: "aaaaa",
                version: null
            }
        ],
        [
            "bbbbb#0001",
            {
                id: "bbbbb",
                version: 1
            }
        ],
        [
            "ccccc#0017",
            {
                id: "ccccc",
                version: 17
            }
        ],
        [
            "ddddd#0917",
            {
                id: "ddddd",
                version: 917
            }
        ],
        [
            "eeeee#7917",
            {
                id: "eeeee",
                version: 7917
            }
        ]
    ];

    test.each(inputs)(`must parse identifier from "%s"`, (identifier, expected) => {
        const result = parseIdentifier(identifier);

        expect(result).toEqual(expected);
    });
});
