import { defineCollection, reference } from 'astro:content';
import { file, glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { CATEGORY_IDS } from './data/categories';
import { BRAND_IDS } from './data/brands';

const devices = defineCollection({
  loader: file('src/content/devices.json'),
  schema: z.object({
    id: z.string(),
    name: z.string(),
    brand: z.enum(BRAND_IDS),
    year: z.number().int().min(2010).max(2100),
    screw: z.string().describe('Vis externes'),
    opening: z.string().describe("Méthode d'ouverture"),
  }),
});

const tools = defineCollection({
  loader: file('src/content/tools.json'),
  schema: z.object({
    id: z.string(),
    name: z.string(),
    description: z.string(),
    essential: z.boolean(),
    price: z.string(),
  }),
});

const tutorials = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './src/content/tutorials' }),
  schema: z.object({
    title: z.string().min(5),
    summary: z.string().min(20).max(220),
    device: reference('devices').nullable(),
    category: z.enum(CATEGORY_IDS as [string, ...string[]]),
    difficulty: z.number().int().min(1).max(5),
    durationMinutes: z.number().int().positive(),
    cost: z.object({ min: z.number().min(0), max: z.number().min(0) }).refine((c) => c.min <= c.max, 'cost.min > cost.max'),
    tools: z.array(reference('tools')).min(1),
    parts: z.array(z.object({ name: z.string(), note: z.string().optional() })).default([]),
    warnings: z.array(z.string()).default([]),
    updated: z.coerce.date(),
    featured: z.boolean().default(false),
  }),
});

export const collections = { devices, tools, tutorials };
