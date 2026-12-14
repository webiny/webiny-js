import type { SelectOption } from "./SelectOption.js";
import type { SelectOptionFormatted } from "./SelectOptionFormatted.js";

export class SelectOptionMapper {
    static toFormatted(option: SelectOption): SelectOptionFormatted {
        const formatted: SelectOptionFormatted = {
            label: option.label,
            value: option.value,
            disabled: option.disabled,
            separator: option.separator,
            options: option.options.map(option => SelectOptionMapper.toFormatted(option))
        };

        if (option.icon) {
            formatted.icon = option.icon;
        }

        return formatted;
    }
}
