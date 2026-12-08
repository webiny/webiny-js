// noinspection JSConstantReassignment
import { TextDecoder } from "util";
import { TextEncoder } from "util";

// @ts-expect-error
global.TextEncoder = TextEncoder;
// @ts-expect-error
global.TextDecoder = TextDecoder;
