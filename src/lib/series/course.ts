import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import type { Lang } from '../../i18n/config.ts';
import { courseSlugs } from '../../i18n/course.ts';
import { languages } from '../../i18n/config.ts';
import type { LanguageAlternates } from '../../i18n/routes.ts';
import { siteName } from '../../i18n/seo.ts';
import { assetPath, isVisible, pathTo } from '../../i18n/site.ts';
import { isoDuration } from './format.ts';

export const COURSE_SERIES_ID = 'sistemas-eletricos-motorhomes';

type CoursePage = CollectionEntry<'seriesPages'>;

interface SeriesVideo {
  video_id: string;
  thumbnail_url?: string;
  duration_seconds: number;
  video_published_at: string | Date;
}

export interface CourseLesson {
  id: string;
  number: number;
  entry: CollectionEntry<'seriesPages'>;
  href: string;
  video?: SeriesVideo;
}

export interface CourseMaterial {
  id: string;
  title: string;
  summary: string;
  kind: CollectionEntry<'seriesMaterials'>['data']['kind'];
  pages: number;
  lessonIds: string[];
  href: string;
}

/** Endereço da aula no idioma da página: `slug`, quando houver, ou `lesson_id`. */
const pageSlug = (page: CoursePage) => page.data.slug ?? page.data.lesson_id;

export const coursePath = (lang: Lang, slug?: string) =>
  pathTo(lang, 'motorhomes', courseSlugs[lang], ...(slug ? [slug] : []));

/** Rotas do curso em um idioma: a página inicial (slug vazio) e as aulas. Em produção só entram páginas `published`. */
export async function coursePaths(lang: Lang) {
  const pages = await getCollection('seriesPages', ({ data }) =>
    data.series_id.id === COURSE_SERIES_ID && data.language === lang && isVisible(data.status));
  return pages.map((entry) => ({ params: { slug: pageSlug(entry) }, props: { entry } }));
}

/** Endereços da mesma página do curso em cada idioma publicado. */
export async function courseAlternates({ data }: CoursePage): Promise<LanguageAlternates> {
  const versions = await getCollection('seriesPages', (page) =>
    page.data.series_id.id === data.series_id.id && page.data.lesson_id === data.lesson_id && isVisible(page.data.status));
  return Object.fromEntries(languages.flatMap((lang) => {
    const version = versions.find((page) => page.data.language === lang);
    return version ? [[lang, coursePath(lang, pageSlug(version))]] : [];
  }));
}

export async function getSeriesVideo(seriesId: string, videoId?: string): Promise<SeriesVideo | undefined> {
  const series = await getEntry('seriesMetadata', seriesId);
  const videos = (series?.data as { videos?: SeriesVideo[] } | undefined)?.videos ?? [];
  return videos.find((video) => video.video_id === videoId);
}

export async function getCourseLessons(seriesId: string, lang: Lang): Promise<CourseLesson[]> {
  const pages = await getCollection('seriesPages', (page) =>
    page.data.series_id.id === seriesId && page.data.language === lang && page.data.lesson_id !== undefined && isVisible(page.data.status));
  pages.sort((a, b) => (a.data.sort_order ?? 0) - (b.data.sort_order ?? 0));
  return Promise.all(pages.map(async (entry) => ({
    id: entry.data.lesson_id!,
    number: entry.data.sort_order ?? 0,
    entry,
    href: coursePath(lang, pageSlug(entry)),
    video: await getSeriesVideo(seriesId, entry.data.youtube_video_id),
  })));
}

export async function getCourseMaterials(seriesId: string, lang: Lang, lessonId?: string): Promise<CourseMaterial[]> {
  const materials = await getCollection('seriesMaterials', ({ data }) =>
    data.series_id.id === seriesId && data.language === lang && (lessonId === undefined || data.lesson_ids.includes(lessonId)));
  return materials
    .sort((a, b) => a.data.sort_order - b.data.sort_order)
    .map(({ data }) => ({
      id: data.material_id,
      title: data.title,
      summary: data.summary,
      kind: data.kind,
      pages: data.pages,
      lessonIds: data.lesson_ids,
      href: assetPath(`downloads/series/${seriesId}/${data.file_name}`),
    }));
}

/** Dados estruturados da página: trilha de navegação e, quando houver, o vídeo da aula. */
export function courseStructuredData({ site, crumbs, video, title, description }: {
  site: URL;
  crumbs: Array<{ name: string; href: string }>;
  video?: SeriesVideo;
  title: string;
  description: string;
}) {
  const url = (href: string) => new URL(href, site).href;
  const breadcrumb = {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map(({ name, href }, index) => ({
      '@type': 'ListItem', position: index + 1, name, item: url(href),
    })),
  };
  const videoObject = video && {
    '@type': 'VideoObject',
    name: title,
    description,
    thumbnailUrl: [video.thumbnail_url ?? `https://i.ytimg.com/vi/${video.video_id}/hqdefault.jpg`],
    uploadDate: new Date(video.video_published_at).toISOString(),
    duration: isoDuration(video.duration_seconds),
    embedUrl: `https://www.youtube.com/embed/${video.video_id}`,
    url: `https://www.youtube.com/watch?v=${video.video_id}`,
    inLanguage: 'pt-BR',
    publisher: { '@type': 'Organization', name: siteName, url: url('/') },
  };
  return { '@context': 'https://schema.org', '@graph': [breadcrumb, ...(videoObject ? [videoObject] : [])] };
}
