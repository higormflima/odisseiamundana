import { execFileSync } from 'node:child_process';

let shallowRepository: boolean | undefined;

function isShallowRepository(): boolean {
  if (shallowRepository === undefined) {
    try {
      shallowRepository = execFileSync('git', ['rev-parse', '--is-shallow-repository'], { encoding: 'utf8' }).trim() === 'true';
    } catch {
      shallowRepository = true;
    }
  }
  return shallowRepository;
}

/**
 * Data ISO do último commit que alterou algum dos arquivos. Sem histórico completo do Git
 * (ex.: clone raso), devolve `undefined`: o sitemap omite a data em vez de publicar uma errada.
 */
export function lastModified(paths: Array<string | undefined>): string | undefined {
  const files = paths.filter((path): path is string => Boolean(path));
  if (!files.length || isShallowRepository()) return undefined;
  try {
    return execFileSync('git', ['log', '-1', '--format=%cI', '--', ...files], { encoding: 'utf8' }).trim() || undefined;
  } catch {
    return undefined;
  }
}
