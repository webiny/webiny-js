import type { SelectOption } from "./SelectOption.js";
import type { SelectOptionFormatted } from "./SelectOptionFormatted.js";

export class SelectOptionMapper {
    static toFormatted(option: SelectOption): SelectOptionFormatted {
        return {
            label: option.label,
            value: option.value,
            disabled: option.disabled,
            separator: option.separator,
            ...(option.icon ? { icon: option.icon } : {}),
            options: option.options.map(option => SelectOptionMapper.toFormatted(option))
        };
    }
}
