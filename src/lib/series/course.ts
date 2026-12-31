import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import type { Lang } from '../../i18n/config.ts';
import { siteName } from '../../i18n/seo.ts';
import { assetPath, isVisible, pathTo } from '../../i18n/site.ts';
import { isoDuration } from './format.ts';

export const COURSE_SLUG = 'curso-sistemas-eletricos';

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

export const coursePath = (lang: Lang, lessonId?: string) =>
  pathTo(lang, 'motorhomes', COURSE_SLUG, ...(lessonId ? [lessonId] : []));

export async function getSeriesVideo(seriesId: string, videoId?: string): Promise<SeriesVideo | undefined> {
  const series = await getEntry('seriesMetadata', seriesId);
  const videos = (series?.data as { videos?: SeriesVideo[] } | undefined)?.videos ?? [];
  return videos.find((video) => video.video_id === videoId);
}

export async function getCourseLessons(seriesId: string, lang: Lang): Promise<CourseLesson[]> {
  const pages = await getCollection('seriesPages', (page) =>
    page.data.series_id.id === seriesId && page.data.lesson_id !== undefined && isVisible(page.data.status));
  pages.sort((a, b) => (a.data.sort_order ?? 0) - (b.data.sort_order ?? 0));
  return Promise.all(pages.map(async (entry) => ({
    id: entry.data.lesson_id!,
    number: entry.data.sort_order ?? 0,
    entry,
    href: coursePath(lang, entry.data.lesson_id),
    video: await getSeriesVideo(seriesId, entry.data.youtube_video_id),
  })));
}

export async function getCourseMaterials(seriesId: string, lessonId?: string): Promise<CourseMaterial[]> {
  const materials = await getCollection('seriesMaterials', ({ data }) =>
    data.series_id.id === seriesId && (lessonId === undefined || data.lesson_ids.includes(lessonId)));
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
