import type { Modifier } from "~/types.js";
import type { ModifierOptions } from "~/types.js";

export default ({ i18n }: ModifierOptions): Modifier => ({
    name: "dateTime",
    execute(value: string) {
        return i18n.dateTime(value);
    }
});
