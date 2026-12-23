import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { z } from "astro/zod";
import { learnCollections } from "./contents/learn/collections";

// Entry ids look like "ai/en/1-principles": <manifest>/<locale>/<file>.
const chapters = defineCollection({
  loader: glob({ pattern: "*/{en,it}/*.mdx", base: "./src/contents/manifest" }),
  schema: z.object({
    chapter: z.string(),
    title: z.string(),
    summary: z.string(),
    priority: z.string().optional(),
    tags: z.array(z.string()).optional(),
    related: z.array(z.string()).optional(),
    version: z.string().optional(),
    updatedAt: z.coerce.date().optional(),
    status: z.string().optional(),
    part: z.number().optional(),
  }),
});

export const collections = { chapters, ...learnCollections };
