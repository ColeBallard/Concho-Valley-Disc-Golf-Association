import { useQuery } from "@tanstack/react-query";
import { useParams } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import {
  User, Lock, Calendar, Disc, Trophy, Target, TrendingUp, Medal,
  ShieldCheck, ExternalLink, Star, MapPin, ChevronDown,
  ChevronRight, BarChart3, Zap, Award, Activity
} from "lucide-react";
import { useState } from "react";

type PublicProfile = {
  id: number;
  username: string;
  displayName?: string | null;
  profilePicture?: string | null;
  udiscUsername?: string | null;
  pdgaNumber?: string | null;
  pdgaRating?: number | null;
  createdAt?: string | null;
  isPrivate: boolean;
  isMember?: boolean;
  memberYear?: number | null;
};

type LeagueStanding = {
  id: number;
  division: string;
  rank: number;
  playerName: string;
  totalPoints: number | null;
  leagueName: string | null;
};

type EventResult = {
  id: number;
  eventName: string;
  eventDate: string | null;
  leagueName: string | null;
  division: string | null;
  position: number | null;
  score: number | null;
  isDnf: boolean;
};

type LeagueStats = {
  private?: boolean;
  results: EventResult[];
  standings: LeagueStanding[];
};

type PdgaRound = { score: number | null; rating: number | null };

type PdgaEvent = {
  id: number;
  eventId: string;
  eventName: string;
  division: string | null;
  divisionName: string | null;
  place: number | null;
  points: string | null;
  tier: string | null;
  startDate: string | null;
  endDate: string | null;
  location: string | null;
  playerRating: number | null;
  par: number | null;
  totalScore: number | null;
  rounds: string | null;
  year: number | null;
};

type PdgaResults = {
  private?: boolean;
  results: PdgaEvent[];
};

function ScoreDisplay({ score }: { score: number | null }) {
  if (score === null) return <span className="text-muted-foreground">-</span>;
  if (score < 0) return <span className="text-green-600 font-semibold">{score}</span>;
  if (score === 0) return <span className="font-semibold">E</span>;
  return <span className="text-red-500 font-semibold">+{score}</span>;
}

function RankBadge({ rank }: { rank: number | null }) {
  if (!rank) return <span className="text-muted-foreground">-</span>;
  if (rank === 1) return <span className="text-yellow-500 font-bold">1st 🥇</span>;
  if (rank === 2) return <span className="text-slate-400 font-bold">2nd 🥈</span>;
  if (rank === 3) return <span className="text-amber-600 font-bold">3rd 🥉</span>;
  return <span className="font-medium text-muted-foreground">{rank}th</span>;
}

function TierBadge({ tier }: { tier: string | null }) {
  if (!tier) return null;
  const colors: Record<string, string> = {
    "NT": "bg-red-100 text-red-700 border-red-300 dark:bg-red-950 dark:text-red-300",
    "ES": "bg-purple-100 text-purple-700 border-purple-300 dark:bg-purple-950 dark:text-purple-300",
    "M": "bg-blue-100 text-blue-700 border-blue-300 dark:bg-blue-950 dark:text-blue-300",
    "A": "bg-green-100 text-green-700 border-green-300 dark:bg-green-950 dark:text-green-300",
    "B/C": "bg-yellow-100 text-yellow-700 border-yellow-300 dark:bg-yellow-950 dark:text-yellow-300",
    "B": "bg-yellow-100 text-yellow-700 border-yellow-300 dark:bg-yellow-950 dark:text-yellow-300",
    "C": "bg-gray-100 text-gray-700 border-gray-300 dark:bg-gray-800 dark:text-gray-300",
    "X": "bg-gray-100 text-gray-700 border-gray-300 dark:bg-gray-800 dark:text-gray-300",
  };
  const cls = colors[tier] || "bg-gray-100 text-gray-700 border-gray-300";
  return (
    <span className={`inline-flex items-center rounded border px-1.5 py-0.5 text-xs font-semibold ${cls}`}>
      {tier}
    </span>
  );
}

function parsePdgaDate(dateStr: string | null): string {
  if (!dateStr) return "";
  try {
    const months: Record<string, string> = {
      Jan: "01", Feb: "02", Mar: "03", Apr: "04", May: "05", Jun: "06",
      Jul: "07", Aug: "08", Sep: "09", Oct: "10", Nov: "11", Dec: "12",
    };
    const m = dateStr.match(/^(\d{2})-([A-Za-z]+)-(\d{4})$/);
    if (m) {
      return `${m[2]} ${m[1]}, ${m[3]}`;
    }
    return dateStr;
  } catch {
    return dateStr;
  }
}

function PdgaEventRows({ evt }: { evt: PdgaEvent }) {
  const [open, setOpen] = useState(false);
  let rounds: PdgaRound[] = [];
  try {
    if (evt.rounds) rounds = JSON.parse(evt.rounds);
  } catch {}

  const avgRoundRating = rounds.filter(r => r.rating).length > 0
    ? Math.round(rounds.filter(r => r.rating).reduce((a, r) => a + (r.rating ?? 0), 0) / rounds.filter(r => r.rating).length)
    : null;

  return (
    <>
      <tr
        className="border-b border-border/50 hover:bg-muted/30 transition-colors cursor-pointer"
        onClick={() => setOpen(o => !o)}
        data-testid={`pdga-event-row-${evt.id}`}
      >
        <td className="py-2.5 px-2 w-6">
          {open
            ? <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
            : <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />}
        </td>
        <td className="py-2.5 px-2">
          <div className="font-medium text-sm leading-tight max-w-[200px] truncate" title={evt.eventName}>
            {evt.eventName}
          </div>
          {evt.location && (
            <div className="flex items-center gap-1 text-xs text-muted-foreground mt-0.5">
              <MapPin className="w-2.5 h-2.5 shrink-0" />
              {evt.location}
            </div>
          )}
        </td>
        <td className="py-2.5 px-2 text-xs text-muted-foreground hidden sm:table-cell whitespace-nowrap">
          {parsePdgaDate(evt.startDate)}
          {evt.endDate && evt.endDate !== evt.startDate && ` – ${parsePdgaDate(evt.endDate)}`}
        </td>
        <td className="py-2.5 px-2 hidden md:table-cell">
          <div className="flex items-center gap-1.5">
            {evt.division && <Badge variant="outline" className="text-xs">{evt.division}</Badge>}
            <TierBadge tier={evt.tier} />
          </div>
        </td>
        <td className="py-2.5 px-2 text-center font-semibold">
          <RankBadge rank={evt.place} />
        </td>
        <td className="py-2.5 px-2 text-right text-xs">
          {avgRoundRating
            ? <span className="font-medium text-primary">{avgRoundRating}</span>
            : <span className="text-muted-foreground">-</span>}
        </td>
      </tr>
      {open && (
        <tr className="bg-muted/20 border-b border-border/50">
          <td colSpan={6} className="py-3 px-5">
            <div className="flex flex-wrap gap-5 text-sm">
              {rounds.length > 0 && (
                <div>
                  <div className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Round Scores & Ratings</div>
                  <div className="flex gap-4 items-start">
                    {rounds.map((r, i) => (
                      <div key={i} className="text-center min-w-[40px]">
                        <div className="text-xs text-muted-foreground mb-1">Rd {i + 1}</div>
                        <div className="font-bold text-lg leading-none">{r.score ?? "-"}</div>
                        {r.rating && <div className="text-xs text-primary mt-1">{r.rating}</div>}
                      </div>
                    ))}
                    {evt.totalScore && (
                      <div className="text-center border-l border-border/50 pl-4 ml-1 min-w-[50px]">
                        <div className="text-xs text-muted-foreground mb-1">Total</div>
                        <div className="font-bold text-lg leading-none">{evt.totalScore}</div>
                        {evt.par !== null && (
                          <div className="text-xs mt-1"><ScoreDisplay score={evt.par} /></div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
              <div className="flex flex-wrap gap-5">
                {evt.playerRating && (
                  <div>
                    <div className="text-xs text-muted-foreground">Pre-Event Rating</div>
                    <div className="font-semibold text-base">{evt.playerRating}</div>
                  </div>
                )}
                {evt.divisionName && (
                  <div>
                    <div className="text-xs text-muted-foreground">Division</div>
                    <div className="font-medium">{evt.divisionName}</div>
                  </div>
                )}
                {evt.points && (
                  <div>
                    <div className="text-xs text-muted-foreground">Points Earned</div>
                    <div className="font-medium">{evt.points}</div>
                  </div>
                )}
                <div className="flex items-end">
                  <a
                    href={`https://www.pdga.com/tour/event/${evt.eventId}#${evt.division}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={e => e.stopPropagation()}
                    className="inline-flex items-center gap-1 text-xs text-primary hover:underline"
                  >
                    Full results on PDGA <ExternalLink className="w-3 h-3" />
                  </a>
                </div>
              </div>
            </div>
          </td>
        </tr>
      )}
    </>
  );
}

function PdgaTournamentSection({ userId, pdgaNumber }: { userId: number; pdgaNumber: string }) {
  const { data, isLoading } = useQuery<PdgaResults>({
    queryKey: ["/api/users", String(userId), "pdga-results"],
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-3">
          <Skeleton className="h-5 w-48" />
        </CardHeader>
        <CardContent className="space-y-2">
          {[...Array(3)].map((_, i) => <Skeleton key={i} className="h-12 w-full" />)}
        </CardContent>
      </Card>
    );
  }

  const results = data?.results ?? [];

  const years = [...new Set(results.map(r => r.year).filter(Boolean))].sort((a, b) => (b ?? 0) - (a ?? 0)) as number[];

  return (
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base flex items-center gap-2">
          <Award className="w-4 h-4 text-primary" />
          PDGA Tournament History
          {results.length > 0 && (
            <Badge variant="outline" className="text-xs font-normal">{results.length} events</Badge>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent>
        {results.length === 0 ? (
          <div className="text-center py-6 text-muted-foreground text-sm">
            <p>No PDGA tournament history available.</p>
          </div>
        ) : (
          <div className="space-y-6">
            {years.map(year => {
              const yearEvents = results
                .filter(r => r.year === year)
                .sort((a, b) => {
                  const toMs = (d: string | null) => d ? new Date(d.replace(/^(\d{2})-([A-Za-z]+)-(\d{4})$/, "$2 $1 $3")).getTime() : 0;
                  return toMs(b.startDate) - toMs(a.startDate);
                });
              return (
                <div key={year}>
                  <div className="flex items-center gap-2 mb-2">
                    <span className="text-sm font-semibold text-muted-foreground">{year}</span>
                    <span className="text-xs text-muted-foreground">({yearEvents.length} event{yearEvents.length !== 1 ? "s" : ""})</span>
                    <div className="flex-1 border-t border-border/50" />
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-border text-xs text-muted-foreground">
                          <th className="w-6 px-2 py-1.5" />
                          <th className="text-left py-1.5 px-2 font-medium">Event</th>
                          <th className="text-left py-1.5 px-2 font-medium hidden sm:table-cell">Date</th>
                          <th className="text-left py-1.5 px-2 font-medium hidden md:table-cell">Div / Tier</th>
                          <th className="text-center py-1.5 px-2 font-medium">Place</th>
                          <th className="text-right py-1.5 px-2 font-medium">Rating</th>
                        </tr>
                      </thead>
                      <tbody>
                        {yearEvents.map(evt => (
                          <PdgaEventRows key={evt.id} evt={evt} />
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function LeagueStatsSection({ userId }: { userId: number }) {
  const { data: stats, isLoading } = useQuery<LeagueStats>({
    queryKey: ["/api/users", String(userId), "league-stats"],
  });

  if (isLoading) {
    return (
      <Card>
        <CardHeader className="pb-3"><Skeleton className="h-5 w-32" /></CardHeader>
        <CardContent className="space-y-2">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-24 w-full" />
        </CardContent>
      </Card>
    );
  }

  if (!stats || stats.private || (!stats.results?.length && !stats.standings?.length)) {
    return null;
  }

  const results = stats.results;
  const standings = stats.standings;
  const totalEvents = results.length;
  const wins = results.filter((r) => r.position === 1 && !r.isDnf).length;
  const scoredResults = results.filter((r) => r.score !== null && !r.isDnf);
  const avgScore = scoredResults.length
    ? scoredResults.reduce((a, r) => a + (r.score ?? 0), 0) / scoredResults.length
    : null;
  const bestPosition = results.reduce<number | null>((best, r) => {
    if (r.isDnf || !r.position) return best;
    return best === null ? r.position : Math.min(best, r.position);
  }, null);

  return (
    <div className="space-y-4">
      {totalEvents > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <Card>
            <CardContent className="py-4 text-center">
              <Target className="w-5 h-5 mx-auto text-muted-foreground mb-1" />
              <div className="text-2xl font-bold" data-testid="stat-events-played">{totalEvents}</div>
              <div className="text-xs text-muted-foreground">League Events</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="py-4 text-center">
              <Trophy className="w-5 h-5 mx-auto text-yellow-500 mb-1" />
              <div className="text-2xl font-bold text-yellow-500" data-testid="stat-wins">{wins}</div>
              <div className="text-xs text-muted-foreground">Wins</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="py-4 text-center">
              <TrendingUp className="w-5 h-5 mx-auto text-muted-foreground mb-1" />
              <div className="text-2xl font-bold" data-testid="stat-avg-score">
                {avgScore !== null
                  ? avgScore > 0 ? `+${avgScore.toFixed(1)}`
                  : avgScore < 0 ? avgScore.toFixed(1)
                  : "E"
                  : "-"}
              </div>
              <div className="text-xs text-muted-foreground">Avg Score</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="py-4 text-center">
              <Medal className="w-5 h-5 mx-auto text-muted-foreground mb-1" />
              <div className="text-2xl font-bold" data-testid="stat-best-finish">
                {bestPosition !== null ? `#${bestPosition}` : "-"}
              </div>
              <div className="text-xs text-muted-foreground">Best Finish</div>
            </CardContent>
          </Card>
        </div>
      )}

      {standings.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Trophy className="w-4 h-4 text-primary" />
              Local League Standings
            </CardTitle>
          </CardHeader>
          <CardContent>
            <table className="w-full text-sm" data-testid="profile-standings-table">
              <thead>
                <tr className="border-b border-border">
                  <th className="text-left py-2 px-2 font-medium text-muted-foreground">League</th>
                  <th className="text-left py-2 px-2 font-medium text-muted-foreground">Division</th>
                  <th className="text-center py-2 px-2 font-medium text-muted-foreground">Rank</th>
                  <th className="text-right py-2 px-2 font-medium text-muted-foreground">Pts</th>
                </tr>
              </thead>
              <tbody>
                {standings.map((s) => (
                  <tr key={s.id} className="border-b border-border/50" data-testid={`profile-standing-${s.id}`}>
                    <td className="py-2.5 px-2 text-muted-foreground text-xs">{s.leagueName || "-"}</td>
                    <td className="py-2.5 px-2">
                      <Badge variant="outline" className="text-xs">{s.division}</Badge>
                    </td>
                    <td className="py-2.5 px-2 text-center"><RankBadge rank={s.rank} /></td>
                    <td className="py-2.5 px-2 text-right font-bold text-primary">{s.totalPoints ?? "-"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </CardContent>
        </Card>
      )}

      {results.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base flex items-center gap-2">
              <Target className="w-4 h-4 text-primary" />
              Local League Results
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-x-auto">
              <table className="w-full text-sm" data-testid="profile-results-table">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-2 px-2 font-medium text-muted-foreground">Event</th>
                    <th className="text-left py-2 px-2 font-medium text-muted-foreground hidden sm:table-cell">Date</th>
                    <th className="text-left py-2 px-2 font-medium text-muted-foreground hidden sm:table-cell">Division</th>
                    <th className="text-center py-2 px-2 font-medium text-muted-foreground">Pos</th>
                    <th className="text-right py-2 px-2 font-medium text-muted-foreground">Score</th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((r) => (
                    <tr key={r.id} className="border-b border-border/50 hover:bg-muted/20 transition-colors" data-testid={`profile-result-${r.id}`}>
                      <td className="py-2.5 px-2 font-medium max-w-[160px] truncate">{r.eventName}</td>
                      <td className="py-2.5 px-2 text-muted-foreground text-xs hidden sm:table-cell">
                        {r.eventDate ? new Date(r.eventDate).toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "-"}
                      </td>
                      <td className="py-2.5 px-2 hidden sm:table-cell">
                        {r.division ? <Badge variant="outline" className="text-xs">{r.division}</Badge> : "-"}
                      </td>
                      <td className="py-2.5 px-2 text-center">
                        {r.isDnf ? (
                          <Badge variant="destructive" className="text-[9px] py-0 px-1">DNF</Badge>
                        ) : (
                          <RankBadge rank={r.position} />
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-right">
                        {r.isDnf ? <span className="text-muted-foreground text-xs">-</span> : <ScoreDisplay score={r.score} />}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function CombinedStatsBanner({
  pdgaRating,
  pdgaResults,
  leagueStats,
}: {
  pdgaRating: number | null | undefined;
  pdgaResults: PdgaEvent[];
  leagueStats: LeagueStats | undefined;
}) {
  const totalPdgaEvents = pdgaResults.length;
  const pdgaWins = pdgaResults.filter(r => r.place === 1).length;

  const pdgaRatings = pdgaResults
    .map(r => r.playerRating)
    .filter((v): v is number => v !== null && v !== undefined);
  const avgPdgaEventRating = pdgaRatings.length > 0
    ? Math.round(pdgaRatings.reduce((a, b) => a + b, 0) / pdgaRatings.length)
    : null;

  const leagueEvents = leagueStats?.results?.length ?? 0;
  const leagueWins = leagueStats?.results?.filter(r => r.position === 1 && !r.isDnf).length ?? 0;
  const totalWins = pdgaWins + leagueWins;
  const totalEvents = totalPdgaEvents + leagueEvents;

  if (totalEvents === 0 && !pdgaRating) return null;

  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {pdgaRating && (
        <Card className="border-primary/30 bg-primary/5">
          <CardContent className="py-4 text-center">
            <BarChart3 className="w-5 h-5 mx-auto text-primary mb-1" />
            <div className="text-2xl font-bold text-primary" data-testid="stat-pdga-rating">{pdgaRating}</div>
            <div className="text-xs text-muted-foreground">PDGA Rating</div>
          </CardContent>
        </Card>
      )}
      {totalEvents > 0 && (
        <Card>
          <CardContent className="py-4 text-center">
            <Zap className="w-5 h-5 mx-auto text-muted-foreground mb-1" />
            <div className="text-2xl font-bold" data-testid="stat-total-events">{totalEvents}</div>
            <div className="text-xs text-muted-foreground">Total Events</div>
          </CardContent>
        </Card>
      )}
      {totalWins > 0 && (
        <Card>
          <CardContent className="py-4 text-center">
            <Trophy className="w-5 h-5 mx-auto text-yellow-500 mb-1" />
            <div className="text-2xl font-bold text-yellow-500" data-testid="stat-total-wins">{totalWins}</div>
            <div className="text-xs text-muted-foreground">Total Wins</div>
          </CardContent>
        </Card>
      )}
      {avgPdgaEventRating && (
        <Card>
          <CardContent className="py-4 text-center">
            <Activity className="w-5 h-5 mx-auto text-muted-foreground mb-1" />
            <div className="text-2xl font-bold" data-testid="stat-avg-event-rating">{avgPdgaEventRating}</div>
            <div className="text-xs text-muted-foreground">Avg Event Rating</div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export default function PublicProfilePage() {
  const params = useParams<{ id: string }>();

  const { data: profile, isLoading, error } = useQuery<PublicProfile>({
    queryKey: ["/api/users", params.id, "profile"],
  });

  const { data: pdgaData } = useQuery<PdgaResults>({
    queryKey: ["/api/users", params.id, "pdga-results"],
    enabled: !!profile && !profile.isPrivate && !!profile.pdgaNumber,
  });

  const { data: leagueStats } = useQuery<LeagueStats>({
    queryKey: ["/api/users", params.id, "league-stats"],
    enabled: !!profile && !profile.isPrivate,
  });

  if (isLoading) {
    return (
      <div className="max-w-3xl mx-auto space-y-6">
        <Skeleton className="h-8 w-48" />
        <Card>
          <CardContent className="py-8">
            <div className="flex items-center gap-4">
              <Skeleton className="w-20 h-20 rounded-full" />
              <div className="space-y-2">
                <Skeleton className="h-6 w-40" />
                <Skeleton className="h-4 w-28" />
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (!profile || error) {
    return (
      <div className="max-w-3xl mx-auto">
        <Card>
          <CardContent className="py-12 text-center">
            <User className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-muted-foreground" data-testid="text-profile-not-found">User not found.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (profile.isPrivate) {
    return (
      <div className="max-w-3xl mx-auto space-y-4">
        <div className="flex items-center gap-3">
          <User className="w-7 h-7 text-primary" />
          <h1 className="text-2xl font-bold" data-testid="text-public-profile-title">{profile.username}</h1>
        </div>
        <Card>
          <CardContent className="py-12 text-center">
            <Lock className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
            <p className="text-lg font-medium mb-1" data-testid="text-profile-private">This profile is private</p>
            <p className="text-sm text-muted-foreground">This user has chosen to keep their profile information hidden.</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const displayName = profile.displayName || profile.username;
  const initials = displayName.split(" ").map((w) => w[0]).join("").toUpperCase().slice(0, 2);
  const memberSince = profile.createdAt
    ? new Date(profile.createdAt).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" })
    : null;

  const pdgaResults = pdgaData?.results ?? [];

  return (
    <div className="max-w-3xl mx-auto space-y-4">
      <div className="flex items-center gap-3">
        <User className="w-7 h-7 text-primary" />
        <h1 className="text-2xl font-bold" data-testid="text-public-profile-title">Player Profile</h1>
      </div>

      <Card>
        <CardContent className="py-6">
          <div className="flex items-start gap-5">
            <Avatar className="w-20 h-20 shrink-0" data-testid="img-public-profile-picture">
              <AvatarImage src={profile.profilePicture || undefined} alt={displayName} />
              <AvatarFallback className="bg-primary/10 text-primary text-2xl font-bold">{initials}</AvatarFallback>
            </Avatar>
            <div className="flex-1 min-w-0">
              <h2 className="text-xl font-bold" data-testid="text-public-display-name">{displayName}</h2>
              {profile.displayName && (
                <p className="text-sm text-muted-foreground" data-testid="text-public-username">@{profile.username}</p>
              )}
              <div className="flex flex-wrap gap-2 mt-2">
                {profile.isMember && (
                  <Badge className="gap-1.5 bg-primary/10 text-primary border-primary/20 hover:bg-primary/15" data-testid="badge-club-member">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {profile.memberYear} CVDGA Member
                  </Badge>
                )}
                {profile.pdgaRating && (
                  <Badge className="gap-1.5 bg-blue-100 text-blue-700 border-blue-300 dark:bg-blue-950 dark:text-blue-300 hover:bg-blue-100" data-testid="badge-pdga-rating-header">
                    <BarChart3 className="w-3.5 h-3.5" />
                    PDGA Rating: {profile.pdgaRating}
                  </Badge>
                )}
              </div>
            </div>
          </div>

          <div className="mt-4 pt-4 border-t border-border/50 grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
            {memberSince && (
              <div className="flex items-center gap-2.5">
                <Calendar className="w-4 h-4 text-muted-foreground shrink-0" />
                <span className="text-muted-foreground">Member since</span>
                <span className="font-medium" data-testid="text-public-member-since">{memberSince}</span>
              </div>
            )}
            {profile.udiscUsername && (
              <div className="flex items-center gap-2.5">
                <Disc className="w-4 h-4 text-muted-foreground shrink-0" />
                <span className="text-muted-foreground">UDisc</span>
                <Badge variant="outline" data-testid="text-public-udisc">{profile.udiscUsername}</Badge>
              </div>
            )}
            {profile.pdgaNumber && (
              <div className="flex items-center gap-2.5">
                <Star className="w-4 h-4 text-muted-foreground shrink-0" />
                <span className="text-muted-foreground">PDGA</span>
                <a
                  href={`https://www.pdga.com/player/${profile.pdgaNumber}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-primary hover:underline font-medium"
                  data-testid="link-pdga-profile"
                >
                  #{profile.pdgaNumber}
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
            )}
          </div>
        </CardContent>
      </Card>

      <CombinedStatsBanner
        pdgaRating={profile.pdgaRating}
        pdgaResults={pdgaResults}
        leagueStats={leagueStats}
      />

      {profile.pdgaNumber && (
        <PdgaTournamentSection
          userId={profile.id}
          pdgaNumber={profile.pdgaNumber}
        />
      )}

      <LeagueStatsSection userId={profile.id} />
    </div>
  );
}
