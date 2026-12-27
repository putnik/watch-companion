import type { EpisodeMatchResult, TrackerEpisode, WatchedEpisodeInfo } from './types.ts';

export interface ParsedEpisodeHeading {
  seasonNumber: number | null;
  episodeNumber: number | null;
  title: string | null;
  isSpecial: boolean;
}

const MONTH_MAP: Record<string, number> = {
  // English
  jan: 1,
  january: 1,
  feb: 2,
  february: 2,
  mar: 3,
  march: 3,
  apr: 4,
  april: 4,
  may: 5,
  jun: 6,
  june: 6,
  jul: 7,
  july: 7,
  aug: 8,
  august: 8,
  sep: 9,
  sept: 9,
  september: 9,
  oct: 10,
  october: 10,
  nov: 11,
  november: 11,
  dec: 12,
  december: 12,
  // Russian
  янв: 1,
  январь: 1,
  января: 1,
  фев: 2,
  февр: 2,
  февраль: 2,
  февраля: 2,
  мар: 3,
  март: 3,
  марта: 3,
  апр: 4,
  апрель: 4,
  апреля: 4,
  май: 5,
  мая: 5,
  июн: 6,
  июнь: 6,
  июня: 6,
  июл: 7,
  июль: 7,
  июля: 7,
  авг: 8,
  август: 8,
  августа: 8,
  сен: 9,
  сент: 9,
  сентябрь: 9,
  сентября: 9,
  окт: 10,
  октябрь: 10,
  октября: 10,
  ноя: 11,
  нояб: 11,
  ноябрь: 11,
  ноября: 11,
  дек: 12,
  декабрь: 12,
  декабря: 12,
};

function formatIsoDate(year: number, month: number, day: number): string | null {
  if (!Number.isInteger(year) || year < 1900 || year > 2100) return null;
  if (!Number.isInteger(month) || month < 1 || month > 12) return null;
  if (!Number.isInteger(day) || day < 1 || day > 31) return null;

  const probe = new Date(Date.UTC(year, month - 1, day));
  if (
    probe.getUTCFullYear() !== year ||
    probe.getUTCMonth() !== month - 1 ||
    probe.getUTCDate() !== day
  ) {
    return null;
  }

  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

/**
 * Extracts a YYYY-MM-DD calendar date from a raw date/timestamp string.
 * Preserves the literal calendar date from ISO strings (e.g. "2025-02-26T00:00:00+0900" -> "2025-02-26")
 * and parses DD.MM.YYYY, English ("Feb 25, 2025" / "25 Feb 2025"), and Russian ("25 февр. 2025 г.") dates.
 */
export function parseAirDate(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const text = raw.trim();
  if (!text) return null;

  // ISO date or timestamp prefix: YYYY-MM-DD (also matches YYYY-MM-DDTHH:mm:ss...)
  const isoMatch = text.match(/(?<!\d)(\d{4})-(\d{2})-(\d{2})(?!\d)/);
  if (isoMatch) {
    return formatIsoDate(Number(isoMatch[1]), Number(isoMatch[2]), Number(isoMatch[3]));
  }

  // Dotted DD.MM.YYYY (common in RU/EU locales, e.g. 25.02.2025)
  const dotMatch = text.match(/(?<!\d)(\d{1,2})\.(\d{1,2})\.(\d{4})(?!\d)/);
  if (dotMatch) {
    return formatIsoDate(Number(dotMatch[3]), Number(dotMatch[2]), Number(dotMatch[1]));
  }

  // Month Day, Year (e.g. "Feb 25, 2025", "February 25, 2025")
  const mdyMatch = text.match(/(?<![A-Za-zА-Яа-яЁё])([A-Za-zА-Яа-яЁё]+)\.?\s+(\d{1,2}),?\s+(\d{4})(?!\d)/u);
  if (mdyMatch) {
    const month = MONTH_MAP[mdyMatch[1]!.toLowerCase()];
    if (month) {
      return formatIsoDate(Number(mdyMatch[3]), month, Number(mdyMatch[2]));
    }
  }

  // Day Month Year (e.g. "25 Feb 2025", "25 февр. 2025 г.")
  const dmyMatch = text.match(/(?<!\d)(\d{1,2})\s+([A-Za-zА-Яа-яЁё]+)\.?,?\s+(\d{4})(?!\d)/u);
  if (dmyMatch) {
    const month = MONTH_MAP[dmyMatch[2]!.toLowerCase()];
    if (month) {
      return formatIsoDate(Number(dmyMatch[3]), month, Number(dmyMatch[1]));
    }
  }

  // Slashed YYYY/MM/DD
  const ymdSlashMatch = text.match(/(?<!\d)(\d{4})\/(\d{1,2})\/(\d{1,2})(?!\d)/);
  if (ymdSlashMatch) {
    return formatIsoDate(
      Number(ymdSlashMatch[1]),
      Number(ymdSlashMatch[2]),
      Number(ymdSlashMatch[3]),
    );
  }

  return null;
}

export function extractDistinctAirDates(rawDates: ReadonlyArray<string | null | undefined>): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const raw of rawDates) {
    const parsed = parseAirDate(raw);
    if (parsed && !seen.has(parsed)) {
      seen.add(parsed);
      out.push(parsed);
    }
  }
  return out;
}

export function diffIsoDatesInDays(dateA: string, dateB: string): number | null {
  const matchA = dateA.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  const matchB = dateB.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!matchA || !matchB) return null;

  const utcA = Date.UTC(Number(matchA[1]), Number(matchA[2]) - 1, Number(matchA[3]));
  const utcB = Date.UTC(Number(matchB[1]), Number(matchB[2]) - 1, Number(matchB[3]));
  return Math.round(Math.abs(utcA - utcB) / 86_400_000);
}

/**
 * Parses episode headings like:
 * - "E9 - The Reunion By the Lake"
 * - "S1 E9 - The Reunion By the Lake"
 * - "S01E09 — The Reunion By the Lake"
 * - "Episode 9: The Reunion By the Lake"
 * - "Серия 9 — Title"
 * - "SP1 - Special Episode"
 * - "E12.5 - Recap"
 */
export function parseEpisodeHeading(raw: string | null | undefined): ParsedEpisodeHeading {
  const text = (raw ?? '').replace(/\s+/g, ' ').trim();
  if (!text) {
    return { seasonNumber: null, episodeNumber: null, title: null, isSpecial: false };
  }

  // S1 E9 - Title / S01E09 - Title / S1:E9 Title / Season 1, Episode 9: Title / С1:Э9 Title
  const seMatch = text.match(
    /^(?:Season|Сезон|S|С)\s*(\d+)\s*(?:[,:·•\-–—]|\s)*\s*(?:Episode|Ep\.?|E|Серия|Эпизод|Э)\s*(\d+(?:\.\d+)?)(?:\s*[-–—:·•]\s*(.+)|\s+(.+))?$/i,
  );
  if (seMatch?.[1] && seMatch[2]) {
    const epNum = Number(seMatch[2]);
    const isSpecial = !Number.isInteger(epNum) || epNum === 0;
    const rawTitle = (seMatch[3] ?? seMatch[4] ?? '').trim();
    return {
      seasonNumber: Number(seMatch[1]),
      episodeNumber: Number.isInteger(epNum) ? epNum : null,
      title: rawTitle || null,
      isSpecial,
    };
  }

  // SP1 - Title / OVA 1 - Title / OAD 1 - Title / Special 1 - Title
  const specialMatch = text.match(
    /^(?:SP|OVA|OAD|Special|Спецвыпуск)\s*(\d+)?(?:\s*[-–—:]\s*(.+))?$/i,
  );
  if (specialMatch && (specialMatch[1] || specialMatch[2])) {
    return {
      seasonNumber: 0,
      episodeNumber: specialMatch[1] ? Number(specialMatch[1]) : null,
      title: specialMatch[2]?.trim() || null,
      isSpecial: true,
    };
  }

  // E9 - Title / Ep. 9 - Title / Episode 9 - Title / Э9 - Title / Серия 9 - Title
  const epMatch = text.match(
    /^(?:E|Ep\.?|Episode|Э|Эпизод|Серия)\s*(\d+(?:\.\d+)?)(?:\s*[-–—:]\s*(.+))?$/i,
  );
  if (epMatch?.[1]) {
    const epNum = Number(epMatch[1]);
    const isSpecial = !Number.isInteger(epNum) || epNum === 0;
    return {
      seasonNumber: null,
      episodeNumber: Number.isInteger(epNum) ? epNum : null,
      title: epMatch[2]?.trim() || null,
      isSpecial,
    };
  }

  // Leading numbered episode: "9. The Reunion By the Lake"
  const numDotMatch = text.match(/^(\d+)\.\s+(.+)$/);
  if (numDotMatch?.[1] && numDotMatch[2]) {
    return {
      seasonNumber: null,
      episodeNumber: Number(numDotMatch[1]),
      title: numDotMatch[2].trim() || null,
      isSpecial: false,
    };
  }

  return {
    seasonNumber: null,
    episodeNumber: null,
    title: text,
    isSpecial: false,
  };
}

export function normalizeEpisodeTitle(raw: string | null | undefined): string {
  if (!raw) return '';
  return raw
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[’'`"“”«»]/g, '')
    .replace(/&/g, ' and ')
    .replace(/[^a-z0-9а-яё]+/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function levenshteinDistance(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let prev = new Array<number>(n + 1);
  let curr = new Array<number>(n + 1);
  for (let j = 0; j <= n; j++) prev[j] = j;

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    const chA = a.charCodeAt(i - 1);
    for (let j = 1; j <= n; j++) {
      const cost = chA === b.charCodeAt(j - 1) ? 0 : 1;
      curr[j] = Math.min(prev[j]! + 1, curr[j - 1]! + 1, prev[j - 1]! + cost);
    }
    [prev, curr] = [curr, prev];
  }

  return prev[n]!;
}

export function computeTitleSimilarity(
  rawA: string | null | undefined,
  rawB: string | null | undefined,
): number {
  const a = normalizeEpisodeTitle(rawA);
  const b = normalizeEpisodeTitle(rawB);
  if (!a || !b) return 0;
  if (a === b) return 1;

  const shorter = a.length <= b.length ? a : b;
  const longer = a.length <= b.length ? b : a;
  if (shorter.length >= 6 && longer.includes(shorter)) {
    const lengthRatio = shorter.length / longer.length;
    return Math.max(0.82, Math.min(0.95, 0.75 + lengthRatio * 0.2));
  }

  const tokensA = new Set(a.split(' ').filter(Boolean));
  const tokensB = new Set(b.split(' ').filter(Boolean));
  let intersection = 0;
  for (const token of tokensA) {
    if (tokensB.has(token)) intersection++;
  }
  const union = tokensA.size + tokensB.size - intersection;
  const jaccard = union > 0 ? intersection / union : 0;

  const maxLen = Math.max(a.length, b.length);
  const editSim = maxLen > 0 ? 1 - levenshteinDistance(a, b) / maxLen : 0;

  return Math.max(jaccard, editSim);
}

export function formatEpisodeLabel(seasonNumber: number, episodeNumber: number): string {
  const s = String(seasonNumber).padStart(2, '0');
  const e = String(episodeNumber).padStart(2, '0');
  return `S${s}E${e}`;
}

const MIN_MATCH_SCORE = 45;
const MIN_MATCH_MARGIN = 15;

export function matchEpisode(
  source: WatchedEpisodeInfo,
  candidates: readonly TrackerEpisode[],
): EpisodeMatchResult | null {
  if (candidates.length === 0) {
    return null;
  }

  const regularSeasons = new Set<number>();
  const regularSorted: TrackerEpisode[] = [];
  for (const ep of candidates) {
    if (!ep.isSpecial && ep.seasonNumber > 0) {
      regularSeasons.add(ep.seasonNumber);
      regularSorted.push(ep);
    }
  }
  regularSorted.sort((a, b) =>
    a.seasonNumber !== b.seasonNumber
      ? a.seasonNumber - b.seasonNumber
      : a.episodeNumber - b.episodeNumber,
  );

  const absoluteIndexById = new Map<string, number>();
  for (let i = 0; i < regularSorted.length; i++) {
    absoluteIndexById.set(regularSorted[i]!.id, i + 1);
  }

  const singleSeasonShow = regularSeasons.size <= 1;
  const sourceAirDate = parseAirDate(source.airDate);
  const sourceTitles = [source.title, source.slugTitle].filter(
    (t): t is string => Boolean(t && t.trim()),
  );

  const scored: Array<{ episode: TrackerEpisode; score: number }> = [];

  for (const candidate of candidates) {
    let score = 0;
    const candidateIsSpecial = candidate.isSpecial || candidate.seasonNumber === 0;

    // 1. Special flag alignment
    if (source.isSpecial) {
      score += candidateIsSpecial ? 20 : -25;
    } else if (candidateIsSpecial) {
      score -= 40;
    }

    // 2. Title similarity (best of extracted title and URL slug title)
    let bestTitleSim = 0;
    if (candidate.title && sourceTitles.length > 0) {
      for (const sourceTitle of sourceTitles) {
        const sim = computeTitleSimilarity(sourceTitle, candidate.title);
        if (sim > bestTitleSim) bestTitleSim = sim;
      }
    }

    if (bestTitleSim >= 0.98) {
      score += 60;
    } else if (bestTitleSim >= 0.8) {
      score += Math.round(52 * bestTitleSim);
    } else if (bestTitleSim >= 0.6) {
      score += Math.round(35 * bestTitleSim);
    }

    // 3. Season & episode number alignment
    const hasSourceSeason =
      typeof source.seasonNumber === 'number' && Number.isFinite(source.seasonNumber);
    const hasSourceEpisode =
      typeof source.episodeNumber === 'number' && Number.isFinite(source.episodeNumber);

    let matchedDirectNumber = false;
    if (hasSourceSeason && hasSourceEpisode) {
      if (
        candidate.seasonNumber === source.seasonNumber &&
        candidate.episodeNumber === source.episodeNumber
      ) {
        score += 50;
        matchedDirectNumber = true;
      } else if (candidate.seasonNumber !== source.seasonNumber) {
        // Mild penalty because anime season numbering often differs between cinemas and trackers.
        score -= 15;
      } else {
        score -= 10;
      }
    } else if (hasSourceEpisode) {
      if (!candidateIsSpecial && candidate.episodeNumber === source.episodeNumber) {
        score += singleSeasonShow ? 45 : 25;
        matchedDirectNumber = true;
      }
    }

    // Absolute episode numbering fallback (e.g. Crunchyroll E25 -> MyShows S02E01)
    if (hasSourceEpisode && !matchedDirectNumber && !candidateIsSpecial) {
      const absNum = absoluteIndexById.get(candidate.id);
      if (absNum !== undefined && absNum === source.episodeNumber) {
        score += 35;
      }
    }

    // 4. Air date proximity (with +/-1-2 day timezone tolerance)
    if (sourceAirDate && candidate.airDates.length > 0) {
      let minDays = Number.POSITIVE_INFINITY;
      for (const candDate of candidate.airDates) {
        const diff = diffIsoDatesInDays(sourceAirDate, candDate);
        if (diff !== null && diff < minDays) {
          minDays = diff;
        }
      }

      if (minDays === 0) {
        score += 40;
      } else if (minDays === 1) {
        score += 35;
      } else if (minDays === 2) {
        score += 15;
      } else if (minDays <= 5) {
        score -= 5;
      } else if (Number.isFinite(minDays)) {
        score -= 25;
      }
    }

    scored.push({ episode: candidate, score });
  }

  scored.sort((a, b) => b.score - a.score);

  const top = scored[0];
  if (!top || top.score < MIN_MATCH_SCORE) {
    return null;
  }

  const secondScore = scored[1]?.score ?? Number.NEGATIVE_INFINITY;
  const margin = Number.isFinite(secondScore) ? top.score - secondScore : top.score;
  if (margin < MIN_MATCH_MARGIN) {
    return null;
  }

  return {
    episode: top.episode,
    score: top.score,
    margin,
  };
}
