import type { Translation } from "../translation";
import { zh_CN } from "./zh_CN";

// 统一为中文文案，避免站点中出现日文。
export const ja: Translation = {
	...zh_CN,
};
