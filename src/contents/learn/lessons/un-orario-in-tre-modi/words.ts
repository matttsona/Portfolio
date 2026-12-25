// The names the small school's Prolog program is written with, in the reader's language. Pure: the unit test reads the
// texts with them.
import type { Names } from "./model.ts";

export const NAMES: Record<"it" | "en", Names> = {
  it: { hour: "ora", days: ["lun", "mar", "mer"], subjects: ["Ita", "Mat", "Sci", "Tec"], day: "G" },
  en: { hour: "hour", days: ["mon", "tue", "wed"], subjects: ["Ita", "Mat", "Sci", "Tec"], day: "D" },
};
