import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const journeyPages = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './content/journeys' }),
  schema: z.object({
    journey_id: reference('journeyMetadata'),
    episode_id: z.string(),
    title: z.string(),
    language: z.enum(['pt', 'en']),
    status: z.enum(['draft', 'reviewed', 'published']),
    youtube_video_id: reference('videoMetadata').optional(),
    sort_order: z.number().int().optional(),
  }),
});

const journeyMetadata = defineCollection({
  loader: glob({
    pattern: '**/*.yaml',
    base: './metadata/journeys',
    generateId: ({ entry }) => entry.replace(/\.yaml$/i, ''),
  }),
});

const videoMetadata = defineCollection({
  loader: glob({
    pattern: '**/*.yaml',
    base: './metadata/videos',
    generateId: ({ entry }) => entry.split('/').at(-1)?.replace(/\.yaml$/i, '') ?? entry,
  }),
});

const collaborationPages = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './content/collaborations' }),
  schema: z.object({
    collaboration_id: reference('collaborationMetadata'),
    language: z.enum(['pt', 'en']),
    status: z.enum(['draft', 'reviewed', 'published']),
  }),
});

const collaborationMetadata = defineCollection({
  loader: glob({
    pattern: '**/*.yaml',
    base: './metadata/collaborations',
    generateId: ({ entry }) => entry.replace(/\.yaml$/i, ''),
  }),
});

const motorhomeProjectPages = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './content/motorhome-projects' }),
  schema: z.object({
    project_id: reference('motorhomeProjectMetadata'),
    title: z.string(),
    language: z.enum(['pt', 'en']),
    status: z.enum(['draft', 'reviewed', 'published']),
  }),
});

const motorhomeProjectMetadata = defineCollection({
  loader: glob({
    pattern: '**/*.yaml',
    base: './metadata/motorhome-projects',
    generateId: ({ entry }) => entry.replace(/\.yaml$/i, ''),
  }),
});

const motorhomeSystemPages = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './content/motorhome-systems' }),
  schema: z.object({
    project_id: reference('motorhomeProjectMetadata'),
    page_id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    featured_video_id: z.string().regex(/^[A-Za-z0-9_-]{11}$/).optional(),
    // `systems` (padrão) reúne etapas do YAML; `layout-model` exibe o modelo 3D de `layout_model`.
    view: z.enum(['systems', 'layout-model']).default('systems'),
    system_ids: z.array(z.string().min(1)).min(1).refine(
      (ids) => new Set(ids).size === ids.length,
      'As etapas de uma página não podem se repetir.',
    ).optional(),
    title: z.string(),
    language: z.enum(['pt', 'en']),
    status: z.enum(['draft', 'reviewed', 'published']),
    sort_order: z.number().int(),
  }).refine(
    (page) => page.view === 'layout-model' || page.system_ids !== undefined,
    'Páginas de sistemas exigem system_ids.',
  ),
});

const seriesMetadata = defineCollection({
  loader: glob({
    pattern: '**/*.yaml',
    base: './metadata/series',
    generateId: ({ entry }) => entry.replace(/\.yaml$/i, ''),
  }),
});

const seriesPages = defineCollection({
  loader: glob({ pattern: '**/*.mdx', base: './content/series' }),
  schema: z.object({
    series_id: reference('seriesMetadata'),
    lesson_id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
    /** Endereço da aula quando difere de `lesson_id`, que é o mesmo em todos os idiomas. */
    slug: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).optional(),
    youtube_video_id: z.string().regex(/^[A-Za-z0-9_-]{11}$/).optional(),
    title: z.string(),
    description: z.string().min(1),
    language: z.enum(['pt', 'en']),
    status: z.enum(['draft', 'reviewed', 'published']),
    sort_order: z.number().int().optional(),
    /** Nome curto da aula nos cards, na trilha e na navegação. */
    short_title: z.string().min(1),
    /** Resposta direta ao tema, exibida na abertura da página. */
    lead: z.string().min(1),
    icon: z.enum(['bolt', 'calculator', 'cable', 'battery', 'system']).default('bolt'),
    share_image: z.string().regex(/^media\/.+\.jpg$/),
    faq: z.array(z.object({ question: z.string().min(1), answer: z.string().min(1) })).default([]),
    /** `pending` avisa no build que a página ainda aguarda revisão de eletricista habilitado. */
    technical_review: z.enum(['not-required', 'pending', 'approved']).default('not-required'),
  }),
});

// Materiais em PDF: o mesmo YAML descreve o card no site e o conteúdo gerado por scripts/build-series-pdfs.mjs.
const seriesMaterials = defineCollection({
  loader: glob({ pattern: '*/downloads/*.yaml', base: './content/series' }),
  schema: z.object({
    series_id: reference('seriesMetadata'),
    material_id: z.string().regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
    language: z.enum(['pt', 'en']).default('pt'),
    title: z.string().min(1),
    summary: z.string().min(1),
    file_name: z.string().regex(/^[a-z0-9-]+\.pdf$/),
    kind: z.enum(['guide', 'checklist', 'diagram', 'table', 'troubleshooting', 'labels', 'worksheet']),
    pages: z.number().int().positive(),
    lesson_ids: z.array(z.string()).min(1),
    sort_order: z.number().int(),
    technical_review: z.enum(['not-required', 'pending', 'approved']).default('not-required'),
  }),
});

export const collections = {
  journeyPages,
  journeyMetadata,
  videoMetadata,
  collaborationPages,
  collaborationMetadata,
  motorhomeProjectPages,
  motorhomeProjectMetadata,
  motorhomeSystemPages,
  seriesMetadata,
  seriesPages,
  seriesMaterials,
};
