import * as cheerio from "cheerio";
import type { AnyNode } from "domhandler";
import { storage } from "./storage";

export async function scrapePdgaRating(pdgaNumber: string): Promise<number | null> {
  try {
    const url = `https://www.pdga.com/player/${pdgaNumber}`;
    const html = await fetchPage(url);
    const $ = cheerio.load(html);

    let rating: number | null = null;

    $("li.current-rating").each((_, el) => {
      const text = $(el).text();
      const match = text.match(/Current\s+Rating[:\s]+(\d+)/i);
      if (match) {
        rating = parseInt(match[1], 10);
      }
    });

    if (rating === null) {
      $("li").each((_, el) => {
        const text = $(el).text().replace(/\s+/g, " ").trim();
        const match = text.match(/^Current Rating[:\s]+(\d+)/i);
        if (match) {
          rating = parseInt(match[1], 10);
        }
      });
    }

    if (rating === null) {
      const ratingMatch = html.match(/Current\s+Rating[^<>]*?(\d{3,4})/i);
      if (ratingMatch) {
        rating = parseInt(ratingMatch[1], 10);
      }
    }

    return rating;
  } catch (err: any) {
    console.log(`[Scraper] Failed to scrape PDGA rating for #${pdgaNumber}: ${err.message}`);
    return null;
  }
}

const USER_AGENT = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36";

const MONTH_MAP: Record<string, number> = {
  Jan: 0, Feb: 1, Mar: 2, Apr: 3, May: 4, Jun: 5,
  Jul: 6, Aug: 7, Sep: 8, Oct: 9, Nov: 10, Dec: 11,
};

async function fetchPage(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: { "User-Agent": USER_AGENT },
    redirect: "follow",
  });
  if (!response.ok) {
    throw new Error(`Failed to fetch ${url}: ${response.status}`);
  }
  return response.text();
}

interface ScrapedEvent {
  shortId: string;
  eventPath: string;
  name: string;
  date: string;
  courseName: string;
  isFinished: boolean;
  isTeamEvent: boolean;
}

function detectTeamEvent(name: string): boolean {
  const lower = name.toLowerCase();
  return (
    lower.includes("double") ||
    lower.includes("doubles") ||
    lower.includes(" dub") ||
    lower.includes("dubs") ||
    lower.includes("pairs") ||
    lower.includes("2-man") ||
    lower.includes("2 man") ||
    lower.includes("scramble") ||
    lower.includes("alt shot") ||
    lower.includes("alternate shot") ||
    lower.includes("best shot") ||
    lower.includes("random doubles") ||
    lower.includes("mixed doubles")
  );
}

function extractEventsFromSchedule(html: string): { events: ScrapedEvent[]; seriesName: string } {
  const $ = cheerio.load(html);
  const events: ScrapedEvent[] = [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let seriesName = "Season";

  $('a[href*="/events/"]').each((_, el) => {
    const href = $(el).attr("href") || "";
    if (href.includes("/add")) return;

    const isLeaderboardLink = href.includes("/leaderboard");
    const basePath = isLeaderboardLink ? href.replace("/leaderboard", "") : href;

    const shortIdMatch = basePath.match(/-([a-zA-Z0-9]{6})$/);
    if (!shortIdMatch) return;
    const shortId = shortIdMatch[1];

    if ($(el).text().includes("Canceled")) return;

    // Extract date from the structured month/day DOM elements
    const monthEl = $(el).find(".text-xs.uppercase").first();
    const monthStr = monthEl.text().trim(); // e.g. "Mar"
    if (!monthStr || !(monthStr in MONTH_MAP)) return;

    const dayStr = monthEl.next().text().trim(); // next sibling has the day number
    const day = parseInt(dayStr, 10);
    if (isNaN(day)) return;

    const monthNum = MONTH_MAP[monthStr];

    // Extract event name from the .leading-tight name container.
    // UDisc structure:
    //   first child div  = subtle league prefix  (e.g. "The Weekenders")
    //   second child div = event name + <span>YEAR</span>  (e.g. "Spring Series 2026 (Singles) - Round #1<span>2026</span>")
    const leadingTight = $(el).find(".leading-tight").first();
    const secondChild = leadingTight.children().eq(1);
    const yearSpanText = secondChild.find("span").first().text().trim(); // e.g. "2026"
    const secondChildText = secondChild.text().trim();

    // Strip the year span text from the END of the second child's text
    // Use lastIndexOf so we don't accidentally remove a year that's part of the name
    let eventNameRaw = secondChildText;
    if (yearSpanText) {
      const lastIdx = secondChildText.lastIndexOf(yearSpanText);
      if (lastIdx > -1) {
        eventNameRaw = secondChildText.substring(0, lastIdx).trim();
      }
    }

    // Fallback: derive name from the URL slug if DOM approach yielded nothing
    const eventName = eventNameRaw ||
      basePath.split("/").pop()?.replace(/-[a-zA-Z0-9]{6}$/, "").replace(/-/g, " ") ||
      "Event";

    // Determine year: prefer an explicit year embedded in the event name itself,
    // otherwise use today's year (the year span is the series creation year, not the event date year)
    const yearInName = eventName.match(/\b(20\d{2})\b/);
    const year = yearInName ? parseInt(yearInName[1], 10) : today.getFullYear();

    const eventDate = new Date(Date.UTC(year, monthNum, day));
    const isFinished = eventDate <= today;
    const dateStr = `${year}-${String(monthNum + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;

    // Extract course name: it sits between the year span and the "•" location separator
    // e.g. "...Round #12026Brentwood Park (9x2) • San Angelo..."  -> "Brentwood Park (9x2)"
    let courseName = "";
    const fullText = $(el).text();
    const bulletIdx = fullText.indexOf("•");
    if (bulletIdx > -1 && yearSpanText) {
      const beforeBullet = fullText.substring(0, bulletIdx);
      const lastYearPos = beforeBullet.lastIndexOf(yearSpanText);
      if (lastYearPos > -1) {
        courseName = beforeBullet.substring(lastYearPos + yearSpanText.length).trim();
      }
    }

    // Derive series name from the first valid event name by stripping round suffix
    if (eventName && seriesName === "Season") {
      const roundMatch = eventName.match(/^(.+?)\s*[-\/]\s*Round\s+#?\d+/i);
      seriesName = roundMatch ? roundMatch[1].trim() : eventName;
    }

    const existing = events.find((e) => e.shortId === shortId);
    if (!existing) {
      events.push({
        shortId,
        eventPath: basePath,
        name: eventName,
        date: dateStr,
        courseName,
        isFinished,
        isTeamEvent: detectTeamEvent(eventName),
      });
    }
  });

  if (seriesName === "Season") {
    const streamMatch = html.match(/streamController\.enqueue\("([\s\S]+?)"\)/);
    if (streamMatch) {
      const raw = streamMatch[1].replace(/\\"/g, '"');
      const pipeMatch = raw.match(/"([^"]*\|[^"]*(?:League|Singles|Doubles)[^"]*)"/);
      if (pipeMatch) {
        seriesName = pipeMatch[1];
      }
    }
  }

  return { events, seriesName };
}

interface LeaderboardEntry {
  playerName: string;
  score: number | null;
  position: number;
  par: number | null;
  division: string | null;
  isDnf: boolean;
}

function cleanPlayerName(raw: string): { name: string; isDnf: boolean } {
  const isDnf = /DNF$/i.test(raw.trim());
  const name = raw
    .replace(/\s*DNF\s*$/i, "")
    .replace(/\s*Entry\s*#\d+\s*$/i, "")
    .trim();
  return { name, isDnf };
}

function inferDivisionsFromPositions(entries: LeaderboardEntry[]): LeaderboardEntry[] {
  if (entries.length === 0) return entries;
  const allHaveDivision = entries.every((e) => e.division);
  if (allHaveDivision) return entries;

  let divNum = 1;
  let prevPos = -1;
  return entries.map((entry) => {
    if (entry.division) {
      prevPos = entry.position;
      return entry;
    }
    if (prevPos !== -1 && entry.position <= prevPos && entry.position === 1) {
      divNum++;
    }
    prevPos = entry.position;
    return { ...entry, division: `Division ${divNum}` };
  });
}

function tryExtractNextData(html: string): any {
  const nextDataMatch = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/);
  if (nextDataMatch) {
    try {
      return JSON.parse(nextDataMatch[1]);
    } catch {
      return null;
    }
  }
  return null;
}

function extractLeaderboardFromNextData(data: any): LeaderboardEntry[] {
  const entries: LeaderboardEntry[] = [];

  const parseDivisionEntries = (items: any[], divisionOverride?: string) => {
    for (const item of items) {
      const rawName =
        item.playerName || item.displayName || item.name ||
        item.player?.name || item.player?.displayName || "";
      if (!rawName) continue;

      const { name, isDnf } = cleanPlayerName(String(rawName));
      const score = item.score ?? item.total ?? item.totalScore ?? item.strokes ?? null;
      const position = item.place ?? item.position ?? item.rank ?? entries.length + 1;
      const par = item.relativeToPar ?? item.par ?? item.toPar ?? null;
      const division = divisionOverride ||
        item.divisionName || item.division || item.pdgaDiv ||
        item.pdgaDivision || item.divName || null;

      entries.push({
        playerName: name,
        score: score != null ? Number(score) : null,
        position: Number(position),
        par: par != null ? Number(par) : null,
        division: division ? String(division) : null,
        isDnf,
      });
    }
  };

  try {
    const pageProps = data?.props?.pageProps || data?.props || {};

    const tryExtract = (obj: any): boolean => {
      if (!obj || typeof obj !== "object") return false;
      if (Array.isArray(obj)) {
        for (const item of obj) {
          if (tryExtract(item)) return true;
        }
        return false;
      }

      const keys = Object.keys(obj);

      for (const key of keys) {
        const sub = obj[key];
        if (
          (key === "leaderboard" || key === "results" || key === "scores" ||
           key === "players" || key === "entries" || key === "standings") &&
          Array.isArray(sub) && sub.length > 0
        ) {
          parseDivisionEntries(sub);
          if (entries.length > 0) return true;
        }

        if (
          (key === "divisions" || key === "divisionResults" || key === "divisionLeaderboard") &&
          Array.isArray(sub) && sub.length > 0
        ) {
          for (const div of sub) {
            const divName = div.name || div.divisionName || div.pdgaDiv || null;
            const players = div.players || div.results || div.entries || div.leaderboard || [];
            if (Array.isArray(players) && players.length > 0) {
              parseDivisionEntries(players, divName ? String(divName) : undefined);
            }
          }
          if (entries.length > 0) return true;
        }
      }

      const hasPlayerFields = keys.some((k) =>
        ["playerName", "name", "displayName", "player"].includes(k.toLowerCase()) ||
        k.toLowerCase().includes("player")
      );
      const hasScoreFields = keys.some((k) =>
        ["score", "total", "totalScore", "strokes", "result"].includes(k.toLowerCase())
      );
      if (hasPlayerFields && hasScoreFields) {
        parseDivisionEntries([obj]);
      }

      for (const key of keys) {
        if (tryExtract(obj[key])) return true;
      }
      return false;
    };

    tryExtract(pageProps);
  } catch {
  }
  return entries;
}

function extractLeaderboardFromHtml(html: string): LeaderboardEntry[] {
  const $ = cheerio.load(html);
  const entries: LeaderboardEntry[] = [];

  function parseScore(text: string): number | null {
    const t = text.trim();
    if (!t || t === "-") return null;
    if (t === "E") return 0;
    const n = parseInt(t.replace(/[^-+\d]/g, ""), 10);
    return isNaN(n) ? null : n;
  }

  function parsePar(text: string): number | null {
    const t = text.trim();
    if (!t || t === "-") return null;
    if (t === "E") return 0;
    const n = parseInt(t.replace(/[^-+\d]/g, ""), 10);
    return isNaN(n) ? null : n;
  }

  function parseTableInDivision(table: any, division: string | null) {
    const rows = $(table).find("tr");
    if (rows.length < 1) return;

    let posIdx = -1, nameIdx = -1, scoreIdx = -1, parIdx = -1;
    rows.first().find("th").each((i, th) => {
      const text = $(th).text().toLowerCase().trim();
      if (text.includes("place") || text === "pos" || text === "#" || text === "position") posIdx = i;
      else if (text.includes("name") || text.includes("player")) nameIdx = i;
      else if (text.includes("score") || text.includes("strokes") || text.includes("total")) scoreIdx = i;
      else if (text.includes("par") || text.includes("+/-") || text === "par") parIdx = i;
    });

    const dataRows = rows.first().find("th").length > 0 ? rows.slice(1) : rows;

    if (posIdx === -1 && nameIdx === -1) {
      posIdx = 0;
      nameIdx = 1;
      scoreIdx = 2;
    }

    dataRows.each((_, row) => {
      const cells = $(row).find("td");
      if (cells.length < 2) return;

      const rawName = cells.eq(nameIdx).text().replace(/\s+/g, " ").trim();
      if (!rawName || /^[\d\s]+$/.test(rawName)) return;

      const { name, isDnf } = cleanPlayerName(rawName);
      if (!name || name.length < 1) return;

      const posText = posIdx >= 0 && posIdx < cells.length ? cells.eq(posIdx).text().trim() : "";
      const scoreText = scoreIdx >= 0 && scoreIdx < cells.length ? cells.eq(scoreIdx).text().trim() : "";
      const parText = parIdx >= 0 && parIdx < cells.length ? cells.eq(parIdx).text().trim() : "";

      const pos = parseInt(posText) || entries.filter((e) => e.division === division).length + 1;
      const score = parseScore(scoreText);
      const par = parText ? parsePar(parText) : null;

      entries.push({ playerName: name, score, position: pos, par, division, isDnf });
    });
  }

  $("h2").each((_, h2) => {
    const headerText = $(h2).text().replace(/\s+/g, " ").trim();
    if (!headerText) return;
    const divisionName = headerText.split(" - ")[0].trim() || headerText;

    const parent = $(h2).parent();
    parent.find("table").each((_, table) => {
      parseTableInDivision(table, divisionName);
    });
  });

  if (entries.length > 0) return entries;

  $("table").each((_, table) => {
    parseTableInDivision(table, null);
  });

  if (entries.length > 0) return inferDivisionsFromPositions(entries);

  const scoreRegex = /(\d+)\s*\.\s*([A-Z][a-z]+(?:\s[A-Z][a-z]+)*)\s+(-?\d+|E|\+\d+)/g;
  let match;
  while ((match = scoreRegex.exec(html)) !== null) {
    const pos = parseInt(match[1]);
    const { name, isDnf } = cleanPlayerName(match[2]);
    const scoreStr = match[3];
    const par = parseScore(scoreStr);
    entries.push({ playerName: name, score: null, position: pos, par, division: null, isDnf });
  }

  return inferDivisionsFromPositions(entries);
}

async function scrapeEventLeaderboard(
  eventPath: string,
  eventId: number,
  leagueId: number
): Promise<number> {
  const leaderboardUrl = `https://udisc.com${eventPath}/leaderboard`;
  console.log(`[Scraper] Fetching leaderboard: ${leaderboardUrl}`);

  let html: string;
  try {
    html = await fetchPage(leaderboardUrl);
  } catch (err: any) {
    console.log(`[Scraper] Failed to fetch leaderboard for ${eventPath}: ${err.message}`);
    return 0;
  }

  let entries: LeaderboardEntry[] = [];

  const nextData = tryExtractNextData(html);
  if (nextData) {
    entries = extractLeaderboardFromNextData(nextData);
    console.log(`[Scraper] Extracted ${entries.length} entries from __NEXT_DATA__`);
  }

  if (entries.length === 0) {
    const streamMatches = html.match(/streamController\.enqueue\("([\s\S]+?)"\)/g) || [];
    for (const sm of streamMatches) {
      try {
        const inner = sm.match(/streamController\.enqueue\("([\s\S]+?)"\)/)?.[1];
        if (!inner) continue;
        const raw = inner
          .replace(/\\n/g, "")
          .replace(/\\t/g, "")
          .replace(/\\"/g, '"')
          .replace(/\\\\/g, "\\");

        const jsonMatches = raw.match(/\{[\s\S]*?\}/g) || [];
        for (const jm of jsonMatches) {
          try {
            const parsed = JSON.parse(jm);
            const extracted = extractLeaderboardFromNextData({ props: { pageProps: parsed } });
            if (extracted.length > 0) {
              entries = extracted;
              break;
            }
          } catch { continue; }
        }
        if (entries.length > 0) break;
      } catch { continue; }
    }
    console.log(`[Scraper] Extracted ${entries.length} entries from stream data`);
  }

  if (entries.length === 0) {
    entries = extractLeaderboardFromHtml(html);
    console.log(`[Scraper] Extracted ${entries.length} entries from HTML`);
  }

  if (entries.length === 0) {
    console.log(`[Scraper] No leaderboard data found for ${eventPath}`);
    return 0;
  }

  const finalEntries = inferDivisionsFromPositions(entries);

  let saved = 0;
  for (const entry of finalEntries) {
    try {
      const player = await storage.upsertLeaguePlayer(leagueId, {
        name: entry.playerName,
        udiscName: entry.playerName,
      });
      await storage.upsertLeagueResult(eventId, player.id, {
        score: entry.score,
        position: entry.position,
        par: entry.par,
        division: entry.division,
        isDnf: entry.isDnf,
      });
      saved++;
    } catch (err: any) {
      console.log(`[Scraper] Error saving result for ${entry.playerName}: ${err.message}`);
    }
  }

  console.log(`[Scraper] Saved ${saved} results for event ${eventId}`);
  return saved;
}

function extractLeagueSlugFromUrl(udiscUrl: string): string | null {
  const match = udiscUrl.match(/udisc\.com\/leagues\/([a-z0-9-]+(?:-[a-zA-Z0-9]{6})?)\/?$/);
  if (match) return match[1];
  return null;
}

export async function scrapeLeague(leagueId: number): Promise<{
  eventsScraped: number;
  playersScraped: number;
  error?: string;
}> {
  const league = await storage.getLeague(leagueId);
  if (!league || !league.udiscUrl) {
    return { eventsScraped: 0, playersScraped: 0, error: "League not found or no UDisc URL" };
  }

  const leagueSlug = extractLeagueSlugFromUrl(league.udiscUrl);
  if (!leagueSlug) {
    return { eventsScraped: 0, playersScraped: 0, error: "Could not parse UDisc URL" };
  }

  const scheduleUrl = `https://udisc.com/leagues/${leagueSlug}/schedule`;
  console.log(`[Scraper] Fetching schedule: ${scheduleUrl}`);

  const scheduleHtml = await fetchPage(scheduleUrl);
  const { events: scrapedEvents, seriesName } = extractEventsFromSchedule(scheduleHtml);

  console.log(`[Scraper] Found ${scrapedEvents.length} total events (past + upcoming), series: "${seriesName}"`);

  let eventsScraped = 0;
  let playersScraped = 0;

  for (const scrapedEvent of scrapedEvents) {
    const eventDate = scrapedEvent.date ? new Date(scrapedEvent.date + "T00:00:00Z") : null;

    const savedEvent = await storage.upsertLeagueEvent(leagueId, {
      name: scrapedEvent.name || seriesName,
      date: eventDate,
      courseName: scrapedEvent.courseName || null,
      isFinished: scrapedEvent.isFinished,
      isTeamEvent: scrapedEvent.isTeamEvent,
      udiscShortId: scrapedEvent.shortId,
      udiscEventPath: scrapedEvent.eventPath,
    });
    eventsScraped++;

    if (scrapedEvent.isFinished && scrapedEvent.eventPath) {
      const existingResults = await storage.getEventResultCount(savedEvent.id);
      if (existingResults === 0) {
        const count = await scrapeEventLeaderboard(scrapedEvent.eventPath, savedEvent.id, leagueId);
        playersScraped += count;
      } else {
        console.log(`[Scraper] Skipping leaderboard for event ${savedEvent.id} (already has ${existingResults} results)`);
      }
    }
  }

  return { eventsScraped, playersScraped };
}

export async function scrapeLeagueLeaderboard(leagueId: number): Promise<{
  eventsScraped: number;
  playersScraped: number;
  error?: string;
}> {
  const marked = await storage.markPastEventsAsFinished();
  if (marked > 0) {
    console.log(`[Scraper] Marked ${marked} past events as finished`);
  }

  const events = await storage.getLeagueEvents(leagueId);
  let playersScraped = 0;
  let eventsScraped = 0;

  for (const event of events) {
    if (event.isFinished && event.udiscEventPath) {
      const count = await scrapeEventLeaderboard(event.udiscEventPath, event.id, leagueId);
      playersScraped += count;
      eventsScraped++;
    }
  }

  return { eventsScraped, playersScraped };
}

export async function scrapeLeagueStandingsFromUrl(leagueId: number): Promise<{ playersScraped: number; error?: string }> {
  const league = await storage.getLeague(leagueId);
  if (!league?.udiscUrl) {
    return { playersScraped: 0, error: "League has no UDisc URL configured" };
  }

  const standingsUrl = league.udiscUrl.replace(/\/$/, "") + "/standings";
  console.log(`[Scraper] Fetching standings: ${standingsUrl}`);

  const html = await fetchPage(standingsUrl);
  const $ = cheerio.load(html);

  const entries: { division: string; rank: number; playerName: string; udiscName: string | null; totalPoints: number | null }[] = [];

  $("table").each((_, table) => {
    const parent = $(table).parent();
    const divLabel = parent.prev().text().replace(/\s+/g, " ").trim();
    const division = divLabel && divLabel.length < 40 ? divLabel : "Open";

    $(table).find("tr").each((ri, row) => {
      const cells = $(row).find("td");
      if (cells.length < 3) return;

      const placeText = cells.eq(0).text().replace(/\s+/g, " ").trim();
      const nameRaw = cells.eq(1).text().replace(/\s+/g, " ").trim();
      const totalText = cells.eq(2).text().replace(/\s+/g, " ").trim();

      if (!placeText || !nameRaw) return;

      const rankNum = parseInt(placeText.replace(/[^0-9]/g, ""), 10);
      if (isNaN(rankNum)) return;

      const atIdx = nameRaw.indexOf("@");
      const playerName = (atIdx > 0 ? nameRaw.substring(0, atIdx) : nameRaw).trim();
      const udiscName = atIdx > 0 ? nameRaw.substring(atIdx + 1).trim() : null;

      if (!playerName) return;

      const totalPoints = totalText ? parseInt(totalText.replace(/[^0-9]/g, ""), 10) : null;

      entries.push({ division, rank: rankNum, playerName, udiscName, totalPoints: isNaN(totalPoints!) ? null : totalPoints });
    });
  });

  console.log(`[Scraper] Found ${entries.length} standing entries across ${new Set(entries.map((e) => e.division)).size} divisions`);

  const saved = await storage.saveLeagueStandings(leagueId, entries);
  return { playersScraped: saved };
}

export async function scrapeAllLeagues(): Promise<{
  totalEventsScraped: number;
  totalPlayersScraped: number;
  errors: string[];
}> {
  const marked = await storage.markPastEventsAsFinished();
  if (marked > 0) {
    console.log(`[Scraper] Marked ${marked} past events as finished`);
  }

  const allLeagues = await storage.getLeagues();
  const activeLeagues = allLeagues.filter((l) => l.isActive && l.udiscUrl);

  let totalEventsScraped = 0;
  let totalPlayersScraped = 0;
  const errors: string[] = [];

  for (const league of activeLeagues) {
    const logEntry = await storage.createScrapeLog(league.id);
    const startTime = Date.now();

    try {
      const result = await scrapeLeague(league.id);
      const duration = Date.now() - startTime;

      await storage.updateScrapeLog(logEntry.id, {
        status: result.error ? "error" : "completed",
        completedAt: new Date(),
        duration,
        eventsScraped: result.eventsScraped,
        playersScraped: result.playersScraped,
        errorMessage: result.error || null,
      });

      totalEventsScraped += result.eventsScraped;
      totalPlayersScraped += result.playersScraped;
      if (result.error) errors.push(`${league.name}: ${result.error}`);
    } catch (err: any) {
      const duration = Date.now() - startTime;
      await storage.updateScrapeLog(logEntry.id, {
        status: "error",
        completedAt: new Date(),
        duration,
        errorMessage: err.message || "Unknown error",
      });
      errors.push(`${league.name}: ${err.message}`);
    }
  }

  return { totalEventsScraped, totalPlayersScraped, errors };
}

interface PdgaEventSummary {
  eventId: string;
  eventName: string;
  division: string;
  divisionName: string;
  place: number | null;
  points: string | null;
  tier: string | null;
  startDate: string | null;
  endDate: string | null;
  year: number;
}

interface PdgaEventDetails {
  location: string | null;
  startDate: string | null;
  endDate: string | null;
  playerRating: number | null;
  par: number | null;
  totalScore: number | null;
  rounds: { score: number | null; rating: number | null }[];
}

function parseEventIdFromHref(href: string): string | null {
  const m = href.match(/\/tour\/event\/(\d+)/);
  return m ? m[1] : null;
}

function parseDivisionText(text: string): { code: string; name: string } | null {
  text = text.replace(/\s+/g, " ").trim();
  if (!text || text.length > 100) return null;
  // "MA1 · Mixed Amateur 1" or "MA1 - Mixed Amateur 1" or "MA1: Mixed Amateur 1"
  const full = text.match(/^([A-Z][A-Z0-9]{0,4})\s*[-·•–—:]\s*(.+)$/);
  if (full) return { code: full[1], name: full[2].trim() };
  // Bare division code like "MA1", "MPO", "FPO"
  const code = text.match(/^([A-Z][A-Z0-9]{0,4})$/);
  if (code) return { code: code[1], name: "" };
  return null;
}

function findTableDivision($: cheerio.CheerioAPI, table: AnyNode): { code: string; name: string } {
  const tryEl = (el: cheerio.Cheerio<any>): { code: string; name: string } | null => {
    if (!el.length) return null;
    return parseDivisionText(el.text());
  };

  // 1. Immediate previous sibling
  let r = tryEl($(table).prev());
  if (r) return r;

  // 2. All previous siblings (closest first)
  let found: { code: string; name: string } | null = null;
  $(table).prevAll().each((_: number, el: AnyNode) => {
    if (found) return false;
    const candidate = parseDivisionText($(el).text());
    if (candidate) { found = candidate; return false; }
  });
  if (found) return found;

  // 3. Parent's previous sibling
  r = tryEl($(table).parent().prev());
  if (r) return r;

  // 4. Heading inside parent's previous sibling
  const parentPrev = $(table).parent().prev();
  if (parentPrev.length) {
    const h = parentPrev.find("h1,h2,h3,h4,h5").first();
    r = tryEl(h.length ? h : parentPrev);
    if (r) return r;
  }

  // 5. Heading inside the same parent container (above the table)
  const parentHeading = $(table).parent().find("h1,h2,h3,h4,h5").first();
  r = tryEl(parentHeading);
  if (r) return r;

  // 6. Grandparent's previous sibling
  r = tryEl($(table).parent().parent().prev());
  if (r) return r;

  return { code: "Unknown", name: "" };
}

function parseDateStr(text: string): { startDate: string | null; endDate: string | null } {
  if (!text) return { startDate: null, endDate: null };
  // "18-Jan-2025 to 19-Jan-2025" or "18-Jan-2025"
  const m1 = text.match(/(\d{2}-[A-Za-z]+-\d{4})(?:\s+to\s+(\d{2}-[A-Za-z]+-\d{4}))?/);
  if (m1) return { startDate: m1[1], endDate: m1[2] || m1[1] };
  // "Jan 18, 2025" or "January 18, 2025"
  const m2 = text.match(/([A-Za-z]+ \d{1,2},?\s*\d{4})(?:\s*[-–to]+\s*([A-Za-z]+ \d{1,2},?\s*\d{4}))?/);
  if (m2) return { startDate: m2[1], endDate: m2[2] || m2[1] };
  return { startDate: null, endDate: null };
}

async function scrapePdgaYearEvents(pdgaNumber: string, year: number): Promise<PdgaEventSummary[]> {
  const url = `https://www.pdga.com/player/${pdgaNumber}/stats/${year}`;
  let html: string;
  try {
    html = await fetchPage(url);
  } catch {
    return [];
  }

  const $ = cheerio.load(html);
  const events: PdgaEventSummary[] = [];

  $("table").each((_, table) => {
    // Only process tables that contain tour/event links
    if (!$(table).find('a[href*="/tour/event/"]').length) return;

    const div = findTableDivision($, table);

    $(table).find("tbody tr").each((_, row) => {
      const cells = $(row).find("td");
      if (cells.length < 3) return;

      // Locate the tournament cell by finding the one with an event link
      let eventId: string | null = null;
      let eventName = "";
      let tournamentIdx = -1;

      cells.each((i, cell) => {
        const a = $(cell).find('a[href*="/tour/event/"]').first();
        if (a.length) {
          eventId = parseEventIdFromHref(a.attr("href") || "");
          eventName = $(cell).text().trim();
          tournamentIdx = i;
          return false;
        }
      });

      if (!eventId || tournamentIdx < 0) return;

      // Columns typically: Place, Points, Tournament, Tier, Dates
      const placeText = cells.eq(tournamentIdx - 2).text().trim();
      const pointsText = cells.eq(tournamentIdx - 1).text().trim();
      const tierText = cells.eq(tournamentIdx + 1).text().trim();
      const datesText = cells.eq(tournamentIdx + 2).text().trim();

      const place = parseInt(placeText) || null;
      const { startDate, endDate } = parseDateStr(datesText);

      events.push({
        eventId,
        eventName,
        division: div.code,
        divisionName: div.name,
        place,
        points: pointsText || null,
        tier: tierText || null,
        startDate,
        endDate,
        year,
      });
    });
  });

  return events;
}

async function scrapePdgaEventDetails(eventId: string, pdgaNumber: string, division: string): Promise<PdgaEventDetails> {
  const url = `https://www.pdga.com/tour/event/${eventId}`;
  let html: string;
  try {
    html = await fetchPage(url);
  } catch {
    return { location: null, startDate: null, endDate: null, playerRating: null, par: null, totalScore: null, rounds: [] };
  }

  const $ = cheerio.load(html);

  let location: string | null = null;
  let startDate: string | null = null;
  let endDate: string | null = null;

  $("li, .views-field, .field-content, div, span").each((_, el) => {
    const text = $(el).clone().children("ul,ol,table").remove().end().text().replace(/\s+/g, " ").trim();
    if (!startDate && (text.startsWith("Date :") || text.startsWith("Date:"))) {
      const dateStr = text.replace(/^Date\s*:\s*/i, "").trim();
      const parsed = parseDateStr(dateStr);
      startDate = parsed.startDate;
      endDate = parsed.endDate;
    }
    if (!location && (text.startsWith("Location :") || text.startsWith("Location:"))) {
      location = text.replace(/^Location\s*:\s*/i, "").trim();
    }
  });

  let playerRating: number | null = null;
  let par: number | null = null;
  let totalScore: number | null = null;
  const rounds: { score: number | null; rating: number | null }[] = [];

  $("table").each((_, table) => {
    let found = false;
    $(table).find("tbody tr").each((_, row) => {
      const pdgaCell = $(row).find("td.pdga-number");
      if (pdgaCell.text().trim() === pdgaNumber) {
        found = true;
        const ratingCell = $(row).find("td.player-rating");
        playerRating = parseInt(ratingCell.text().trim()) || null;

        const parCell = $(row).find("td.par");
        const parText = parCell.text().trim();
        if (parText && parText !== "E") {
          par = parseInt(parText.replace(/[^-+\d]/g, "")) || null;
        } else if (parText === "E") {
          par = 0;
        }

        const totalCell = $(row).find("td.total");
        totalScore = parseInt(totalCell.text().trim()) || null;

        const roundCells = $(row).find("td.round");
        const roundRatingCells = $(row).find("td.round-rating");

        roundCells.each((ri, rc) => {
          const scoreText = $(rc).text().trim();
          const score = parseInt(scoreText) || null;
          const ratingText = roundRatingCells.eq(ri).text().trim();
          const rating = parseInt(ratingText) || null;
          rounds.push({ score, rating });
        });
      }
      return !found;
    });
  });

  return { location, startDate, endDate, playerRating, par, totalScore, rounds };
}

function getPdgaYearsFromPage(html: string, pdgaNumber: string): number[] {
  const yearSet = new Set<number>();
  const matches = html.matchAll(new RegExp(`/player/${pdgaNumber}/stats/(\\d{4})`, "g"));
  for (const m of matches) {
    yearSet.add(parseInt(m[1]));
  }
  // Always include the current year so new events are picked up
  yearSet.add(new Date().getFullYear());
  return [...yearSet].sort((a, b) => b - a);
}

export async function scrapePdgaPlayerHistory(
  userId: number,
  pdgaNumber: string,
  force = false
): Promise<{ eventsScraped: number; eventsSkipped: number; error?: string }> {
  console.log(`[PDGA Scraper] Starting history scrape for player #${pdgaNumber} (userId=${userId}, force=${force})`);

  let playerPageHtml: string;
  try {
    playerPageHtml = await fetchPage(`https://www.pdga.com/player/${pdgaNumber}`);
  } catch (err: any) {
    return { eventsScraped: 0, eventsSkipped: 0, error: `Could not fetch player page: ${err.message}` };
  }

  const years = getPdgaYearsFromPage(playerPageHtml, pdgaNumber);
  console.log(`[PDGA Scraper] Years to scrape: ${years.join(", ")}`);

  let eventsScraped = 0;
  let eventsSkipped = 0;

  for (const year of years) {
    console.log(`[PDGA Scraper] Scraping year ${year}`);
    const yearEvents = await scrapePdgaYearEvents(pdgaNumber, year);
    console.log(`[PDGA Scraper] Found ${yearEvents.length} events in ${year}`);

    for (const evt of yearEvents) {
      // When not forcing, skip events that already have complete data
      if (!force) {
        const alreadyScraped = await storage.hasPdgaPlayerEvent(userId, evt.eventId);
        if (alreadyScraped) {
          eventsSkipped++;
          continue;
        }
      }

      const details = await scrapePdgaEventDetails(evt.eventId, pdgaNumber, evt.division);

      await storage.savePdgaPlayerEvent({
        userId,
        pdgaNumber,
        eventId: evt.eventId,
        eventName: evt.eventName,
        division: evt.division,
        divisionName: evt.divisionName,
        place: evt.place,
        points: evt.points,
        tier: evt.tier,
        startDate: details.startDate || evt.startDate,
        endDate: details.endDate || evt.endDate,
        location: details.location,
        playerRating: details.playerRating,
        par: details.par,
        totalScore: details.totalScore,
        rounds: details.rounds.length > 0 ? JSON.stringify(details.rounds) : null,
        year: evt.year,
      });

      eventsScraped++;
      console.log(`[PDGA Scraper] Saved event ${evt.eventName} (${evt.division}) in ${year}`);
    }
  }

  console.log(`[PDGA Scraper] Done — scraped ${eventsScraped}, skipped ${eventsSkipped}`);
  return { eventsScraped, eventsSkipped };
}
