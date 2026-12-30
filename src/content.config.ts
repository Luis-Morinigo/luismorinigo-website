import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { articleCategories } from '@/lib/articles';

/** Entry id = file name without extension: "home.es", "ana-garcia.en", "acme". */
const yamlFiles = (base: string) =>
  glob({
    pattern: '**/*.{yaml,yml}',
    base,
    generateId: ({ entry }) => entry.replace(/\.ya?ml$/, ''),
  });

/** Collections with one file per language (`<slug>.es.yaml`, `<slug>.en.yaml`). */
export const localizedCollections = [
  'home',
  'testimonials',
  'projects',
  'articles',
  'legal',
] as const;

/** Legal pages: one Markdown file per page and language (`privacidad.es.md`). */
export const legalPages = ['privacidad', 'terminos'] as const;

/** Home sections the chatbot can link to. */
export const homeSections = [
  'sobre-mi',
  'metodologia',
  'servicios',
  'testimonios',
  'proyectos',
  'contacto',
] as const;

const text = z.string().min(1);

/** Animated example of a solution: one shape per kind, drawn by SolutionExample.astro. */
const solutionExample = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('orders'),
    menu: z.array(text).length(4),
    heading: text,
    action: text,
    rows: z.array(z.object({ name: text, detail: text })).length(3),
    working: text,
    ready: text,
    waiting: text,
    notice: text,
  }),
  z.object({
    kind: z.literal('reconciliation'),
    heading: text,
    schedule: text,
    rows: z.array(z.object({ name: text, detail: text, amount: text })).length(3),
    searching: text,
    match: text,
    review: text,
    /** `**text**` marks the emphasised phrase. */
    notice: text,
  }),
  z.object({
    kind: z.literal('integration'),
    store: z.object({ heading: text, code: text, name: text, amount: text, status: text }),
    stock: z.object({ heading: text, name: text, before: text, after: text, unit: text }),
    invoicing: z.object({ heading: text, code: text, name: text, amount: text, status: text }),
  }),
  z.object({
    kind: z.literal('assistant'),
    heading: text,
    question: text,
    searching: text,
    answer: text,
    source: text,
    document: text,
    clauses: z.array(text).length(3),
  }),
  z.object({
    kind: z.literal('training'),
    heading: text,
    week: text,
    practicing: text,
    people: z.array(z.object({ name: text, area: text, result: text.optional() })).length(3),
    notice: text,
  }),
]);
export type SolutionExample = z.infer<typeof solutionExample>;

/** Section heading. */
const heading = z.object({
  title: z.string().min(1),
  lead: z.string().min(1),
});

const home = defineCollection({
  loader: yamlFiles('./src/content/home'),
  schema: ({ image }) =>
    z
      .object({
        draft: z.boolean(),
        /** Page h1 (visually hidden: the visible titles are the hero messages). */
        title: z.string().min(1),
        hero: z.object({
          slides: z
            .array(
              z.object({
                title: z.string().min(1),
                description: z.string().min(1),
              }),
            )
            .length(3),
          secondaryCta: z.string().min(1),
          /** Cut-out photo: transparent background, from the waist up. */
          photo: image().optional(),
          photoAlt: z.string().min(1),
        }),
        about: z.object({
          title: z.string().min(1),
          paragraphs: z.array(z.string().min(1)).min(1),
          /** Companies of the career, shown in a small carousel: logo next to the name. */
          companies: z.array(z.object({ name: z.string().min(1), logo: image().optional() })),
          /** Cut-out photo, different from the one in the hero. */
          photo: image().optional(),
          photoAlt: z.string().min(1),
        }),
        methodology: z.object({
          title: z.string().min(1),
          /** `**text**` marks the key word. */
          steps: z.array(z.string().min(1)).length(4),
        }),
        services: heading.extend({
          items: z
            .array(
              z.object({
                /** The problem, as the client says it. */
                problem: text,
                title: text,
                text,
                /** The data is made up, so the caption says it is an example (principle 2). */
                caption: text.regex(/^(Ejemplo|Example): /, 'caption must start with "Ejemplo: "'),
                example: solutionExample,
                /** Replaces the animated example once it is ready (4:3). */
                image: image().optional(),
                imageAlt: text.optional(),
                /** File name inside public/ejemplos/ (16:9, no sound): replaces the example too. */
                video: z
                  .string()
                  .regex(/^[\w-]+\.mp4$/)
                  .optional(),
              }),
            )
            .min(1),
        }),
        testimonials: heading,
        projects: heading,
        contact: heading.extend({
          /** Options of the "services of interest" checkboxes. */
          services: z.array(z.string().min(1)).min(1),
        }),
        chatbot: z.object({
          greeting: z.string().min(1),
          replies: z
            .array(
              z.object({
                label: z.string().min(1),
                answer: z.string().min(1),
                section: z.enum(homeSections),
                linkLabel: z.string().min(1),
              }),
            )
            .min(1),
        }),
      })
      // The photo placeholders only exist while the entry is a draft (principle 2).
      .refine((data) => data.draft || data.hero.photo !== undefined, {
        message: 'hero.photo is required once the entry is published (draft: false)',
        path: ['hero', 'photo'],
      })
      .refine((data) => data.draft || data.about.photo !== undefined, {
        message: 'about.photo is required once the entry is published (draft: false)',
        path: ['about', 'photo'],
      })
      .refine((data) => data.services.items.every((s) => !s.image || s.imageAlt), {
        message: 'imageAlt is required when a solution has an image',
        path: ['services', 'items'],
      })
      // Same rule for the logo placeholders of the companies.
      .refine((data) => data.draft || data.about.companies.every((c) => c.logo !== undefined), {
        message: 'every about.companies entry needs a logo once published (draft: false)',
        path: ['about', 'companies'],
      }),
});

const testimonials = defineCollection({
  loader: yamlFiles('./src/content/testimonials'),
  schema: ({ image }) =>
    z
      .object({
        draft: z.boolean(),
        order: z.number().int(),
        quote: z.string().min(1),
        name: z.string().min(1),
        /** Role and company: the logo has no text of its own. */
        role: z.string().min(1),
        /** Optional: without it the initials are shown. */
        photo: image().optional(),
        /** Company logo, in a light version: it goes on a dark strip. */
        logo: image().optional(),
      })
      // The logo placeholder only exists while the entry is a draft (principle 2).
      .refine((data) => data.draft || data.logo !== undefined, {
        message: 'logo is required once the entry is published (draft: false)',
        path: ['logo'],
      }),
});

const projects = defineCollection({
  loader: yamlFiles('./src/content/projects'),
  schema: ({ image }) =>
    z
      .object({
        draft: z.boolean(),
        order: z.number().int(),
        title: z.string().min(1),
        description: z.string().min(1),
        image: image().optional(),
        imageAlt: z.string().min(1).optional(),
      })
      .refine((data) => data.image === undefined || data.imageAlt !== undefined, {
        message: 'imageAlt is required when image is set',
        path: ['imageAlt'],
      })
      // The screenshot placeholder only exists while the entry is a draft (principle 2).
      .refine((data) => data.draft || data.image !== undefined, {
        message: 'image is required once the entry is published (draft: false)',
        path: ['image'],
      }),
});

/** Articles of Recursos: Markdown, one file per language (`<slug>.es.md`, `<slug>.en.md`). */
const articles = defineCollection({
  loader: glob({
    pattern: '**/*.md',
    base: './src/content/articles',
    generateId: ({ entry }) => entry.replace(/\.md$/, ''),
  }),
  schema: ({ image }) =>
    z
      .object({
        draft: z.boolean(),
        title: z.string().min(1),
        description: z.string().min(1),
        category: z.enum(articleCategories),
        date: z.coerce.date().optional(),
        cover: image().optional(),
        coverAlt: z.string().min(1).optional(),
        /** File name inside public/descargas/; the build fails if it does not exist. */
        download: z
          .string()
          .regex(/^[\w.-]+$/, 'download must be a file name inside public/descargas/')
          .optional(),
      })
      .refine((data) => data.cover === undefined || data.coverAlt !== undefined, {
        message: 'coverAlt is required when cover is set',
        path: ['coverAlt'],
      }),
});

/**
 * Privacy policy and terms of use. Sections are `##` headings without numbers
 * (the page numbers them), so each anchor is the plain slug: `#cookies`.
 * `draft: true` while data is missing (tax id, address, lawyer review).
 */
const legal = defineCollection({
  loader: glob({
    pattern: '**/*.md',
    base: './src/content/legal',
    generateId: ({ entry }) => entry.replace(/\.md$/, ''),
  }),
  schema: z.object({
    draft: z.boolean(),
    title: z.string().min(1),
    description: z.string().min(1),
    updated: z.coerce.date(),
  }),
});

export const collections = { home, testimonials, projects, articles, legal };
