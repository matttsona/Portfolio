// src/contents/learn/collections.ts
// The course's Astro collections, spread into src/content.config.ts. The fields are checked by catalogue.ts,
// which lists every mistake in the course at once: Astro alone would stop at the first file.
import { readdir, readFile } from "node:fs/promises";
import { join, relative, sep } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { defineCollection } from "astro:content";
import { glob, type Loader } from "astro/loaders";

// The tests build fixture courses: LEARN_CONTENT is the folder to read instead (tests/unit/learn-build.test.ts).
const base = process.env.LEARN_CONTENT ? pathToFileURL(`${process.env.LEARN_CONTENT}/`) : "./src/contents/learn/";

/** "courses/base.yaml" -> "base", "lessons/model/lesson.yaml" -> "model", "lessons/model/it.mdx" -> "model/it". */
const generateId = ({ entry }: { entry: string }) =>
  entry.replace(/^[^/]+\//, "").replace(/(\/lesson)?\.[a-z]+$/, "");

const read = (pattern: string) => defineCollection({ loader: glob({ pattern, base, generateId }) });

/** The other files of the lessons, as text: the checks look for demos and data that nothing uses. And published.txt. */
const files: Loader = {
  name: "learn-files",
  async load({ config, store, watcher, generateDigest, logger }) {
    const root = fileURLToPath(config.root);
    const lessons = fileURLToPath(new URL("lessons/", new URL(base, config.root)));
    const published = fileURLToPath(new URL("published.txt", new URL(base, config.root)));
    const slashes = (path: string) => path.replaceAll(sep, "/");
    const readAll = async () => {
      const found = await readdir(lessons, { recursive: true, withFileTypes: true }).catch(() => []);
      const entries = await Promise.all(
        found
          .filter((item) => item.isFile() && item.name !== "lesson.yaml")
          .map(async (item) => {
            const path = join(item.parentPath, item.name);
            const id = slashes(relative(lessons, path));
            return { id, body: await readFile(path, "utf-8"), filePath: slashes(relative(root, path)) };
          }),
      );
      const list = await readFile(published, "utf-8").catch(() => undefined);
      store.clear();
      if (list !== undefined) store.set({ id: "published.txt", body: list, filePath: slashes(relative(root, published)), data: {}, digest: generateDigest(list) });
      for (const entry of entries) {
        if (entry.id.includes("/")) store.set({ ...entry, data: {}, digest: generateDigest(entry.body) });
      }
    };
    await readAll();
    // One reading at a time: two at once could end in the wrong order, and leave the older text.
    let last = Promise.resolve();
    watcher?.add([lessons, published]);
    watcher?.on("all", (_event, path) => {
      if (relative(lessons, path).startsWith("..") && relative(published, path) !== "") return;
      last = last.then(readAll).catch((error) => logger.warn(`The course was not read again: ${error}`));
    });
  },
};

export const learnCollections = {
  learnCourses: read("courses/*.yaml"),
  learnConcepts: read("concepts/*.yaml"),
  learnLessons: read("lessons/*/lesson.yaml"),
  learnTexts: read("lessons/*/{it,en}.mdx"),
  learnFiles: defineCollection({ loader: files }),
};
