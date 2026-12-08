import type { Modifier } from "~/types.js";
import type { ModifierOptions } from "~/types.js";

export default ({ i18n }: ModifierOptions): Modifier => ({
    name: "date",
    execute(value) {
        return i18n.date(value);
    }
});
