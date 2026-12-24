// The words the lesson's demos share, and how tall their drawings are.
import type { DemoContext } from "@/scripts/learn/kit/demo";
import "./view.css";

export const words = {
  it: { action: "azione", comedy: "commedia", you: "tu", volcano: "Vulcano", heist: "Rapina", escape: "Fuga", wedding: "Nozze", letters: "Lettere", silence: "Silenzio", yourAction: "Azione", yourComedy: "Commedia" },
  en: { action: "action", comedy: "comedy", you: "you", volcano: "Volcano", heist: "Heist", escape: "Escape", wedding: "Wedding", letters: "Letters", silence: "Silence", yourAction: "Action", yourComedy: "Comedy" },
};

/** A number inside a multiplication: a negative one in brackets. */
export const factor = (n: number, number: (n: number) => string) => (n < 0 ? `(${number(n)})` : number(n));
export const tall = ({ room }: Pick<DemoContext<object, unknown>, "room">, rest: number, least = 220, most = 380) => Math.max(least, Math.min(most, Math.floor(room() - rest)));
