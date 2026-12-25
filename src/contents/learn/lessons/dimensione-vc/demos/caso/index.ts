// The experiment of the random labels, on a hundred penguins: a rigid model and one that can learn anything by heart, with
// the real answers and with those of a coin.
import { createChoice } from "@/scripts/learn/kit/controls";
import { defineDemo } from "@/scripts/learn/kit/demo";
import { createPlot } from "@/scripts/learn/kit/plot";
import { createKey } from "@/scripts/learn/kit/strip";
import { type Labels, type Learner, NEW, SEEN, trial, type Trial } from "../../samples";
import { shade, tall } from "../../view";

const LEARNERS: Learner[] = ["line", "neighbour"], LABELS: Labels[] = ["sex", "coin"];
/** Each is worked out when it is asked for, once. */
const trials = new Map<string, Trial>();
function trialOf(labels: Labels, learner: Learner): Trial {
  const key = `${labels} ${learner}`, known = trials.get(key) ?? trial(labels, learner);
  trials.set(key, known);
  return known;
}
const X = { min: 31, max: 60, step: 5 }, Y = { min: 12.5, max: 22, step: 2.5 }, PAD = { top: 26, right: 6, bottom: 42, left: 38 };
/** Out of 100, a whole number. */
const share = (errors: number, of: number) => Math.round((100 * errors) / of);

interface State {
  labels: Labels;
  learner: Learner;
  /** What has been tried, "labels learner". */
  tried: string[];
}

export default defineDemo({
  initial: { labels: "sex", learner: "line", tried: ["sex line"] } as State,
  text: {
    it: {
      labels: "Etichette", sex: "sesso vero", coin: "moneta", learner: "Modello", line: "retta", neighbour: "vicino",
      full: "maschio, o testa", empty: "femmina, o croce", across: "lunghezza del becco, mm", up: "altezza del becco, mm",
      say: "{learner}, {labels}: {seen} errori sui {all} pinguini visti, {fresh} sui {others} nuovi, cioè {share} su 100.", ofLine: "La retta migliore", ofNeighbour: "Il vicino più simile", ofSex: "con il sesso vero", ofCoin: "con le etichette della moneta",
      caption: "Errori su 100: visti → nuovi",
    },
    en: {
      labels: "Labels", sex: "real sex", coin: "coin", learner: "Model", line: "line", neighbour: "neighbour",
      full: "male, or heads", empty: "female, or tails", across: "bill length, mm", up: "bill depth, mm",
      say: "{learner}, {labels}: {seen} errors on the {all} penguins seen, {fresh} on the {others} new ones, that is {share} out of 100.", ofLine: "The best line", ofNeighbour: "The most similar neighbour", ofSex: "with the real sex", ofCoin: "with the coin’s labels",
      caption: "Errors out of 100: seen → new",
    },
  },
  mount(root, context) {
    const { store, t } = context, canvas = document.createElement("canvas");
    canvas.setAttribute("aria-hidden", "true");
    const plot = createPlot(canvas, {
      x: { ...X, label: t("across") }, y: { ...Y, label: t("up") }, padding: PAD, height: () => tall(context, 420, 190, 320),
      paint(plot) {
        const { labels, learner } = store.get(), { labels: known, answer } = trialOf(labels, learner);
        shade(plot, { x: X, y: Y, size: [canvas.clientWidth - PAD.left - PAD.right, canvas.clientHeight - PAD.top - PAD.bottom] }, (place) => answer(place) === 1);
        plot.axes();
        plot.points(SEEN.filter((_, i) => known[i] === 0), { shape: "ring", size: 7 });
        plot.points(SEEN.filter((_, i) => known[i] === 1), { size: 7 });
      },
    }, context);
    const labels = createChoice(context, "labels", { label: t("labels"), options: LABELS.map((value) => ({ value, text: t(value) })) });
    const learner = createChoice(context, "learner", { label: t("learner"), options: LEARNERS.map((value) => ({ value, text: t(value) })) });
    const table = document.createElement("table"), together = document.createElement("div");
    table.className = "results";
    const cells = new Map<string, HTMLTableCellElement>(), head = table.createTHead().insertRow(), body = table.createTBody();
    const heading = (text: string, scope: string) => Object.assign(document.createElement("th"), { textContent: text, scope });
    table.createCaption().textContent = t("caption");
    head.append(document.createElement("td"), ...LABELS.map((what) => heading(t(what), "col")));
    for (const who of LEARNERS) {
      const row = body.insertRow();
      row.append(heading(t(who), "row"));
      for (const what of LABELS) cells.set(`${what} ${who}`, row.insertCell());
    }
    together.className = "together";
    together.append(labels.element, learner.element);
    root.append(createKey([{ mark: "disc", text: t("full"), strong: true }, { mark: "ring", text: t("empty") }]), canvas, together, table);
    return () => {
      const state = store.get(), key = `${state.labels} ${state.learner}`;
      if (!state.tried.includes(key)) return void store.set({ tried: [...state.tried, key] });
      labels.update();
      learner.update();
      for (const [name, cell] of cells) {
        const { seen, fresh } = trialOf(...(name.split(" ") as [Labels, Learner]));
        cell.textContent = state.tried.includes(name) ? `${share(seen, SEEN.length)} → ${share(fresh, NEW.length)}` : "?";
        cell.toggleAttribute("data-now", name === key);
      }
      plot.redraw();
    };
  },
  say({ store, t }) {
    const { labels, learner } = store.get(), { seen, fresh } = trialOf(labels, learner);
    return t("say", { learner: t(learner === "line" ? "ofLine" : "ofNeighbour"), labels: t(labels === "sex" ? "ofSex" : "ofCoin"), seen, all: SEEN.length, fresh, others: NEW.length, share: share(fresh, NEW.length) });
  },
  goals: { heart: ({ tried }) => LABELS.every((labels) => tried.includes(`${labels} neighbour`)) },
});
