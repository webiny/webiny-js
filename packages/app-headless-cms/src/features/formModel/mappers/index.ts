import type { ICmsFieldTypeMapper } from "../abstractions.js";
import { TextFieldMapper } from "./TextFieldMapper.js";
import { LongTextFieldMapper } from "./TextFieldMapper.js";
import { JsonFieldMapper } from "./TextFieldMapper.js";
import { NumberFieldMapper } from "./NumberFieldMapper.js";
import { BooleanFieldMapper } from "./BooleanFieldMapper.js";
import { DateTimeFieldMapper } from "./DateTimeFieldMapper.js";
import { FileFieldMapper } from "./FileFieldMapper.js";
import { AssetFieldMapper } from "./AssetFieldMapper.js";
import { RichTextFieldMapper } from "./RichTextFieldMapper.js";
import { ObjectFieldMapper } from "./ObjectFieldMapper.js";
import { DynamicZoneFieldMapper } from "./DynamicZoneFieldMapper.js";
import { RefFieldMapper } from "./RefFieldMapper.js";

export function createBuiltInMappers(): ICmsFieldTypeMapper[] {
    return [
        new TextFieldMapper(),
        new LongTextFieldMapper(),
        new JsonFieldMapper(),
        new NumberFieldMapper(),
        new BooleanFieldMapper(),
        new DateTimeFieldMapper(),
        new FileFieldMapper(),
        new AssetFieldMapper(),
        new RichTextFieldMapper(),
        new ObjectFieldMapper(),
        new DynamicZoneFieldMapper(),
        new RefFieldMapper()
    ];
}
