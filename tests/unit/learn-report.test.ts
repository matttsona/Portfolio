// tests/unit/learn-report.test.ts
// "Report a mistake": the text a report is made of, and the two addresses that carry it.
import assert from "node:assert/strict";
import { test } from "node:test";
import { issueAddress, mailAddress, reportText, reportTitle, type Lines } from "../../src/scripts/learn/report-text.ts";

const names: Lines = { lesson: "Lezione", where: "Dove", kind: "Tipo", page: "Pagina", language: "Lingua", version: "Versione della lezione" };
const facts: Lines = {
  lesson: "Che cos’è un modello",
  where: "Quanto ci si può fidare della probabilità",
  kind: "non è chiaro",
  page: "https://example.org/learn/ai/fondamenti/che-cos-e-un-modello#quanto-ci-si-puo-fidare-della-probabilita",
  language: "italiano",
  version: "1",
};
const title = reportTitle("Capire l’AI", facts), report = (typed: string) => reportText(names, facts, typed);
const mail = (text: string) => mailAddress("someone@example.org", title, text), issue = (text: string) => issueAddress("https://example.org/a/b", title, text);
/** What whoever receives the address reads in it. (A "+" would come out as a space.) */
const field = ({ href }: { href: string }, name: string) => new URL(href).searchParams.get(name);
const inMail = (text: string) => text.replaceAll("\n", "\r\n");
const CUT = " […]";

test("the text: a line for each fact, then what the reader wrote, and nothing else", () => {
  const lines = [
    "Lezione: Che cos’è un modello",
    "Dove: Quanto ci si può fidare della probabilità",
    "Tipo: non è chiaro",
    `Pagina: ${facts.page}`,
    "Lingua: italiano",
    "Versione della lezione: 1",
  ].join("\n");
  assert.equal(report(""), lines);
  assert.equal(report(" \n "), lines);
  assert.equal(report("\n Riga uno.\n\n  Riga due. "), `${lines}\n\nRiga uno.\n\n  Riga due.`);
  assert.equal(title, "Capire l’AI | Che cos’è un modello: non è chiaro");
});

test("both addresses bring the text whole, whatever is in it", () => {
  for (const typed of ["", "Perché 7 + 5 = 13 & non 12?", "«Così» dice \"l'AI\", 100% <b>#1</b> `x`\n\na/b?c=d&e;f, g:h@i", "Un 🐧, due 🐧🐧\n\tfine\\"]) {
    const text = report(typed), [byMail, byIssue] = [mail(text), issue(text)];
    assert.ok(byMail.whole && byIssue.whole);
    assert.equal(field(byMail, "subject"), title);
    assert.equal(field(byMail, "body"), inMail(text));
    assert.equal(field(byIssue, "title"), title);
    assert.equal(field(byIssue, "body"), text);
    for (const { href } of [byMail, byIssue]) assert.match(href, /^[\w:/@.?=&%!~*'()-]+$/, "nothing a mail program or a browser would have to guess");
    assert.doesNotMatch(byMail.href, /(?<!%0D)%0A/, "an email's lines end with both signs");
  }
});

test("where they go, and the only things they ask for", () => {
  const byMail = new URL(mail(report("a")).href), byIssue = new URL(issue(report("a")).href);
  assert.equal(byMail.protocol + byMail.pathname, "mailto:someone@example.org");
  assert.deepEqual([...byMail.searchParams.keys()], ["subject", "body"]);
  assert.equal(byIssue.origin + byIssue.pathname, "https://example.org/a/b/issues/new");
  assert.deepEqual([...byIssue.searchParams.keys()], ["title", "body"]);
});

test("a text too long for an address: its beginning, up to a whole word, and it is said", () => {
  const words = "La frase è lunga, perché chi legge ha molto da dire; e così va a capo.\n";
  const usual = report(words.repeat(9)), long = report(words.repeat(14));
  assert.ok(long.length - report("").length > 900, "the longest the field takes, or nearly");
  assert.ok(mail(usual).whole, "a long report still goes whole by email");
  assert.ok(issue(long).whole);
  const cut = mail(long), body = field(cut, "body")!;
  assert.equal(cut.whole, false);
  assert.ok(cut.href.length <= 2000 && cut.href.length > 1900, `${cut.href.length}`);
  assert.ok(body.endsWith(CUT));
  const kept = body.slice(0, -CUT.length);
  assert.ok(inMail(long).startsWith(kept));
  assert.match(inMail(long).slice(kept.length), /^\s/, "it stops between two words");
});

test("signs that take many characters in an address: cut where they can be, never in half", () => {
  // Three and four bytes each, and no space to stop at.
  for (const sign of ["字", "🐧"]) {
    const typed = sign.repeat(1000 / sign.length), text = report(typed);
    for (const [address, room] of [[mail(text), 2000], [issue(text), 3500]] as const) {
      const body = field(address, "body")!.replaceAll("\r\n", "\n");
      assert.equal(address.whole, false);
      assert.ok(address.href.length <= room, `${address.href.length}`);
      assert.ok(body.startsWith(`${report("")}\n\n${sign.repeat(50)}`), "the facts are all there, and what fits of the rest");
      assert.match(body, new RegExp(`^[^]*(${sign}) \\[…\\]$`, "u"));
      assert.doesNotMatch(body, /\uFFFD/);
    }
  }
  // Half a sign, left by a field that counts to a thousand: no error, and the rest is whole.
  assert.equal(field(mail(report("fine \uD83D")), "body"), inMail(report("fine \uFFFD")));
});
