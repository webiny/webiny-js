import type { ValueInputKind } from "./ValueInputKind.js";

const ENTER_TEXT = "Enter a value.";
const CHOOSE_TEXT = "Choose a value.";
const DATE_TEXT = "Choose a date.";

const TEXT_BY_KIND: Record<ValueInputKind, string | null> = {
    none: null,
    text: ENTER_TEXT,
    number: ENTER_TEXT,
    textList: ENTER_TEXT,
    numberList: ENTER_TEXT,
    numberPair: ENTER_TEXT,
    boolean: CHOOSE_TEXT,
    choice: CHOOSE_TEXT,
    choiceList: CHOOSE_TEXT,
    date: DATE_TEXT,
    dateTime: DATE_TEXT
};

/** The error of a condition row saved without a value; none for an operator that takes no value. */
export class EmptyValueText {
    private constructor(private readonly kind: ValueInputKind) {}

    static for(kind: ValueInputKind): EmptyValueText {
        return new EmptyValueText(kind);
    }

    get text(): string | null {
        return TEXT_BY_KIND[this.kind];
    }
}
