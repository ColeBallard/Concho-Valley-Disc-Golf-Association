import { useQuery } from "@tanstack/react-query";
import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Link, useParams } from "wouter";
import {
  Trophy,
  ChevronRight,
  ChevronLeft,
  Calendar,
  MapPin,
  User,
  Medal,
  Star,
  DollarSign,
  ExternalLink,
  Users,
  Filter,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import type {
  League,
  LeagueEvent,
  LeaguePlayer,
  LeagueResult,
} from "@shared/schema";

interface CalendarEvent {
  id: number;
  name: string;
  date: string | null;
  leagueId: number | null;
  leagueName: string | null;
  courseName: string | null;
  isFinished: boolean | null;
  udiscEventPath: string | null;
}

function EventCalendar() {
  const today = new Date();
  const [viewMonth, setViewMonth] = useState(today.getMonth());
  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [selectedDay, setSelectedDay] = useState<number | null>(null);

  const { data: allEvents, isLoading } = useQuery<CalendarEvent[]>({
    queryKey: ["/api/calendar-events"],
  });

  const monthNames = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const dayNames = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

  const firstDayOfMonth = new Date(viewYear, viewMonth, 1).getDay();
  const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();

  const eventsByDay = new Map<number, CalendarEvent[]>();
  if (allEvents) {
    for (const ev of allEvents) {
      if (!ev.date) continue;
      const d = new Date(ev.date);
      if (d.getFullYear() === viewYear && d.getMonth() === viewMonth) {
        const day = d.getDate();
        if (!eventsByDay.has(day)) eventsByDay.set(day, []);
        eventsByDay.get(day)!.push(ev);
      }
    }
  }

  const selectedEvents =
    selectedDay != null ? (eventsByDay.get(selectedDay) ?? []) : [];

  const upcomingEvents = (allEvents ?? [])
    .filter((ev) => {
      if (!ev.date) return false;
      return (
        new Date(ev.date) >=
        new Date(today.getFullYear(), today.getMonth(), today.getDate())
      );
    })
    .slice(0, 5);

  function prevMonth() {
    setSelectedDay(null);
    if (viewMonth === 0) {
      setViewMonth(11);
      setViewYear((y) => y - 1);
    } else setViewMonth((m) => m - 1);
  }
  function nextMonth() {
    setSelectedDay(null);
    if (viewMonth === 11) {
      setViewMonth(0);
      setViewYear((y) => y + 1);
    } else setViewMonth((m) => m + 1);
  }

  const cells: (number | null)[] = [
    ...Array(firstDayOfMonth).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => i + 1),
  ];
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <Card data-testid="card-event-calendar">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-lg">
          Calendar
        </CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-48 w-full" />
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <Button
                variant="ghost"
                size="sm"
                onClick={prevMonth}
                data-testid="button-prev-month"
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span
                className="font-semibold text-sm"
                data-testid="text-calendar-month"
              >
                {monthNames[viewMonth]} {viewYear}
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={nextMonth}
                data-testid="button-next-month"
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>

            <div className="grid grid-cols-7 gap-0.5">
              {dayNames.map((d) => (
                <div
                  key={d}
                  className="text-center text-[10px] font-medium text-muted-foreground py-1"
                >
                  {d}
                </div>
              ))}
              {cells.map((day, idx) => {
                const hasEvents = day != null && eventsByDay.has(day);
                const isToday =
                  day != null &&
                  day === today.getDate() &&
                  viewMonth === today.getMonth() &&
                  viewYear === today.getFullYear();
                const isSelected = day != null && day === selectedDay;
                return (
                  <div
                    key={idx}
                    onClick={() => {
                      if (day != null && hasEvents)
                        setSelectedDay(isSelected ? null : day);
                    }}
                    className={[
                      "relative text-center text-xs py-1.5 rounded transition-colors",
                      day == null ? "opacity-0 pointer-events-none" : "",
                      hasEvents
                        ? "cursor-pointer hover:bg-primary/20"
                        : "cursor-default",
                      isSelected
                        ? "bg-primary text-primary-foreground font-bold"
                        : "",
                      isToday && !isSelected
                        ? "ring-1 ring-primary font-semibold"
                        : "",
                    ]
                      .filter(Boolean)
                      .join(" ")}
                    data-testid={
                      day != null ? `calendar-day-${day}` : undefined
                    }
                  >
                    {day}
                    {hasEvents && (
                      <span
                        className={`absolute bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full ${isSelected ? "bg-primary-foreground" : "bg-primary"}`}
                      />
                    )}
                  </div>
                );
              })}
            </div>

            {selectedDay != null && selectedEvents.length > 0 && (
              <div
                className="space-y-2 pt-2 border-t border-border"
                data-testid="selected-day-events"
              >
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  {monthNames[viewMonth]} {selectedDay}
                </p>
                {selectedEvents.map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-start gap-2 p-2 rounded-md bg-muted/40"
                    data-testid={`calendar-event-${ev.id}`}
                  >
                    <div className="min-w-0 flex-1">
                      {ev.leagueId ? (
                        <Link
                          href={`/league/${ev.leagueId}/event/${ev.id}`}
                          className="font-medium text-sm hover:underline text-primary"
                        >
                          {ev.name}
                        </Link>
                      ) : (
                        <span className="font-medium text-sm">{ev.name}</span>
                      )}
                      <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-0.5 text-xs text-muted-foreground">
                        {ev.leagueName && (
                          <span className="flex items-center gap-1">
                            <Trophy className="w-3 h-3" />
                            {ev.leagueName}
                          </span>
                        )}
                        {ev.courseName && (
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {ev.courseName}
                          </span>
                        )}
                      </div>
                    </div>
                    <Badge
                      variant={ev.isFinished ? "default" : "secondary"}
                      className="text-[10px] shrink-0"
                    >
                      {ev.isFinished ? "Final" : "Upcoming"}
                    </Badge>
                  </div>
                ))}
              </div>
            )}

            {selectedDay == null && (
              <div
                className="pt-2 border-t border-border space-y-2"
                data-testid="upcoming-events-list"
              >
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
                  Upcoming Events
                </p>
                {upcomingEvents.length === 0 ? (
                  <p className="text-xs text-muted-foreground">
                    No upcoming events scheduled.
                  </p>
                ) : (
                  upcomingEvents.map((ev) => (
                    <div
                      key={ev.id}
                      className="flex items-start gap-2 p-2 rounded-md bg-muted/40"
                      data-testid={`upcoming-event-${ev.id}`}
                    >
                      <div className="min-w-0 flex-1">
                        {ev.leagueId ? (
                          <Link
                            href={`/league/${ev.leagueId}/event/${ev.id}`}
                            className="font-medium text-sm hover:underline text-primary"
                          >
                            {ev.name}
                          </Link>
                        ) : (
                          <span className="font-medium text-sm">{ev.name}</span>
                        )}
                        <div className="flex flex-wrap gap-x-3 gap-y-0.5 mt-0.5 text-xs text-muted-foreground">
                          {ev.date && (
                            <span className="flex items-center gap-1">
                              <Calendar className="w-3 h-3" />
                              {new Date(ev.date).toLocaleDateString()}
                            </span>
                          )}
                          {ev.leagueName && (
                            <span className="flex items-center gap-1">
                              <Trophy className="w-3 h-3" />
                              {ev.leagueName}
                            </span>
                          )}
                          {ev.courseName && (
                            <span className="flex items-center gap-1">
                              <MapPin className="w-3 h-3" />
                              {ev.courseName}
                            </span>
                          )}
                        </div>
                      </div>
                      <Badge
                        variant={ev.isFinished ? "default" : "secondary"}
                        className="text-[10px] shrink-0"
                      >
                        {ev.isFinished ? "Final" : "Upcoming"}
                      </Badge>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function PayoutCalculator() {
  const [numPlayers, setNumPlayers] = useState("");
  const [prizePool, setPrizePool] = useState("");
  const [percentPaid, setPercentPaid] = useState("30");
  const [rounding, setRounding] = useState("up");
  const [distribution, setDistribution] = useState("linear-descending");
  const [payouts, setPayouts] = useState<{ place: number; amount: number }[]>(
    [],
  );
  const [error, setError] = useState("");

  function calculate() {
    setError("");
    const players = parseInt(numPlayers, 10);
    const pool = parseFloat(prizePool);
    const pct = parseFloat(percentPaid);

    if (!players || players < 1) {
      setError("Enter a valid number of players.");
      return;
    }
    if (!pool || pool <= 0) {
      setError("Enter a valid prize pool amount.");
      return;
    }
    if (!pct || pct <= 0 || pct > 100) {
      setError("Percentage must be between 1 and 100.");
      return;
    }

    const rawNumPaid = players * (pct / 100);
    const numPaid = Math.max(
      1,
      rounding === "up" ? Math.ceil(rawNumPaid) : Math.floor(rawNumPaid),
    );
    const n = numPaid;
    const triangleNum = (n * (n + 1)) / 2;

    const amounts = Array.from({ length: n }, (_, i) => {
      const weight = n - i;
      return Math.round((weight / triangleNum) * pool * 100) / 100;
    });

    setPayouts(amounts.map((amount, i) => ({ place: i + 1, amount })));
  }

  const totalPayout = payouts.reduce((sum, p) => sum + p.amount, 0);

  return (
    <Card data-testid="card-payout-calculator">
      <CardHeader className="pb-3">
        <CardTitle className="flex items-center gap-2 text-base">
          Payout Calculator
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="num-players">Number of Players</Label>
            <Input
              id="num-players"
              type="number"
              min="1"
              placeholder="e.g. 24"
              value={numPlayers}
              onChange={(e) => setNumPlayers(e.target.value)}
              data-testid="input-num-players"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="prize-pool">Total Prize Pool ($)</Label>
            <Input
              id="prize-pool"
              type="number"
              min="0"
              step="0.01"
              placeholder="e.g. 500"
              value={prizePool}
              onChange={(e) => setPrizePool(e.target.value)}
              data-testid="input-prize-pool"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="percent-paid">% of Field Paid Out</Label>
            <Input
              id="percent-paid"
              type="number"
              min="1"
              max="100"
              placeholder="e.g. 33"
              defaultValue="30"
              value={percentPaid}
              onChange={(e) => setPercentPaid(e.target.value)}
              data-testid="input-percent-paid"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="rounding">Rounding (# Paid Out)</Label>
            <Select value={rounding} onValueChange={setRounding}>
              <SelectTrigger id="rounding" data-testid="select-rounding">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="up">Round Up</SelectItem>
                <SelectItem value="down">Round Down</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5 sm:col-span-2">
            <Label htmlFor="distribution">Distribution Method</Label>
            <Select value={distribution} onValueChange={setDistribution}>
              <SelectTrigger
                id="distribution"
                data-testid="select-distribution"
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="linear-descending">
                  Linear Descending
                </SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>

        {error && (
          <p
            className="text-sm text-destructive"
            data-testid="text-payout-error"
          >
            {error}
          </p>
        )}

        <Button
          onClick={calculate}
          className="w-full"
          data-testid="button-calculate-payouts"
        >
          Calculate
        </Button>

        {payouts.length > 0 && (
          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between text-sm font-medium text-muted-foreground border-b border-border pb-1">
              <span>Place</span>
              <span>Payout</span>
            </div>
            <div className="space-y-1 max-h-64 overflow-y-auto pr-1">
              {payouts.map((p) => (
                <div
                  key={p.place}
                  className="flex items-center justify-between text-sm py-1.5 px-2 rounded-md odd:bg-muted/30"
                  data-testid={`payout-row-${p.place}`}
                >
                  <span className="font-medium">
                    {p.place === 1
                      ? "1st"
                      : p.place === 2
                        ? "2nd"
                        : p.place === 3
                          ? "3rd"
                          : `${p.place}th`}{" "}
                    Place
                  </span>
                  <span className="font-bold text-primary">
                    $
                    {p.amount.toLocaleString(undefined, {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-between text-sm font-semibold pt-1 border-t border-border">
              <span>Total Paid Out</span>
              <span data-testid="text-total-payout">
                $
                {totalPayout.toLocaleString(undefined, {
                  minimumFractionDigits: 2,
                  maximumFractionDigits: 2,
                })}
              </span>
            </div>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function useAutoScrape() {
  useEffect(() => {
    fetch("/api/leagues/auto-scrape", { method: "POST" })
      .then((r) => r.json())
      .then((data) => {
        if (data.triggered) {
          console.log(
            "[AutoScrape] Scrape triggered — last ran:",
            data.lastScrapeAt ?? "never",
          );
        }
      })
      .catch(() => {});
  }, []);
}

export function LeagueListPage() {
  useAutoScrape();

  const { data: leagues, isLoading } = useQuery<League[]>({
    queryKey: ["/api/leagues"],
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Calendar className="w-7 h-7 text-primary" />
        <h1 className="text-2xl font-bold" data-testid="text-league-title">
          Events
        </h1>
      </div>

      <EventCalendar />

      <div className="flex items-center gap-3 pt-2">
        <Trophy className="w-5 h-5 text-primary" />
        <h2 className="text-xl font-bold">Leagues</h2>
      </div>

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <Card key={i}>
              <CardContent className="py-4">
                <Skeleton className="h-12 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : leagues && leagues.length > 0 ? (
        <div className="space-y-3">
          {leagues.map((l) => (
            <Card
              key={l.id}
              className="hover:bg-muted/30 transition-colors"
              data-testid={`league-${l.id}`}
            >
              <CardContent className="py-4 px-4 flex items-center gap-3">
                <Link
                  href={`/league/${l.id}`}
                  className="flex items-center gap-3 flex-1 min-w-0 cursor-pointer"
                >
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                    <Trophy className="w-5 h-5 text-primary" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-medium">{l.name}</div>
                    <Badge
                      variant={l.isActive ? "default" : "secondary"}
                      className="text-[10px] mt-0.5"
                    >
                      {l.isActive ? "Active" : "Inactive"}
                    </Badge>
                  </div>
                </Link>
                <div className="flex items-center gap-2 shrink-0">
                  {l.udiscUrl && (
                    <a
                      href={l.udiscUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-muted-foreground hover:text-primary transition-colors p-1"
                      data-testid={`league-udisc-link-${l.id}`}
                      title="View on UDisc"
                    >
                      <ExternalLink className="w-4 h-4" />
                    </a>
                  )}
                  <Link
                    href={`/league/${l.id}`}
                    className="text-muted-foreground"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </Link>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <Trophy className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">
              No leagues set up yet. Check back soon!
            </p>
          </CardContent>
        </Card>
      )}

      <PayoutCalculator />
    </div>
  );
}


export function LeagueDetailPage() {
  useAutoScrape();

  const params = useParams<{ id: string }>();

  const [statusFilter, setStatusFilter] = useState<"upcoming" | "past" | "all">("upcoming");
  const [eventTypeFilter, setEventTypeFilter] = useState<"all" | "singles" | "doubles">("all");
  const [courseFilter, setCourseFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const { data: league, isLoading: loadingLeague } = useQuery<League>({
    queryKey: ["/api/leagues", params.id],
  });

  const { data: events, isLoading: loadingEvents } = useQuery<
    (LeagueEvent & { resultCount: number })[]
  >({
    queryKey: ["/api/leagues", params.id, "events"],
  });

  if (loadingLeague) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (!league) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <p className="text-muted-foreground">League not found.</p>
        </CardContent>
      </Card>
    );
  }

  const scheduleUrl = league.udiscUrl
    ? `${league.udiscUrl.replace(/\/$/, "")}/schedule`
    : null;

  const uniqueCourses = Array.from(
    new Set((events ?? []).map((e) => e.courseName).filter(Boolean) as string[])
  ).sort();

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const filteredEvents = (events ?? []).filter((e) => {
    const eventDate = e.date ? new Date(e.date) : null;

    if (statusFilter === "upcoming") {
      if (!eventDate || eventDate < today) return false;
    } else if (statusFilter === "past") {
      if (!eventDate || eventDate >= today) return false;
    }

    if (eventTypeFilter === "singles" && (e as any).isTeamEvent) return false;
    if (eventTypeFilter === "doubles" && !(e as any).isTeamEvent) return false;

    if (courseFilter !== "all" && e.courseName !== courseFilter) return false;

    if (dateFrom && eventDate) {
      const from = new Date(dateFrom + "T00:00:00");
      if (eventDate < from) return false;
    }
    if (dateTo && eventDate) {
      const to = new Date(dateTo + "T23:59:59");
      if (eventDate > to) return false;
    }

    return true;
  });

  const isFiltered =
    statusFilter !== "upcoming" ||
    eventTypeFilter !== "all" ||
    courseFilter !== "all" ||
    dateFrom !== "" ||
    dateTo !== "";

  function resetFilters() {
    setStatusFilter("upcoming");
    setEventTypeFilter("all");
    setCourseFilter("all");
    setDateFrom("");
    setDateTo("");
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 flex-wrap">
        <Link href="/league">
          <Button variant="ghost" size="sm">
            Back
          </Button>
        </Link>
        <h1
          className="text-2xl font-bold flex-1"
          data-testid="text-league-name"
        >
          {league.name}
        </h1>
        {league.udiscUrl && (
          <a
            href={league.udiscUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary transition-colors"
            data-testid="league-udisc-url"
            title="View league on UDisc"
          >
            <ExternalLink className="w-4 h-4" />
            UDisc
          </a>
        )}
      </div>

      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Calendar className="w-5 h-5 text-primary" />
              Schedule
            </CardTitle>
            <div className="flex items-center gap-2">
              {isFiltered && (
                <span className="text-xs text-muted-foreground">
                  {filteredEvents.length} result{filteredEvents.length !== 1 ? "s" : ""}
                </span>
              )}
              {scheduleUrl && (
                <a
                  href={scheduleUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-1 text-xs text-muted-foreground hover:text-primary transition-colors"
                  data-testid="league-schedule-udisc-link"
                  title="View schedule on UDisc"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  UDisc Schedule
                </a>
              )}
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Filter bar */}
          <div className="space-y-3 pb-3 border-b border-border">
            {/* Status toggle */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-medium text-muted-foreground flex items-center gap-1 w-16 shrink-0">
                <Filter className="w-3 h-3" />
                Status
              </span>
              <div className="flex gap-1 flex-wrap" data-testid="filter-status">
                {(["upcoming", "past", "all"] as const).map((s) => (
                  <button
                    key={s}
                    onClick={() => setStatusFilter(s)}
                    data-testid={`filter-status-${s}`}
                    className={[
                      "px-3 py-1 rounded-full text-xs font-medium transition-colors border",
                      statusFilter === s
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-background text-muted-foreground border-border hover:border-primary hover:text-foreground",
                    ].join(" ")}
                  >
                    {s.charAt(0).toUpperCase() + s.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {/* Event type toggle */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-medium text-muted-foreground flex items-center gap-1 w-16 shrink-0">
                <Users className="w-3 h-3" />
                Type
              </span>
              <div className="flex gap-1 flex-wrap" data-testid="filter-type">
                {(["all", "singles", "doubles"] as const).map((t) => (
                  <button
                    key={t}
                    onClick={() => setEventTypeFilter(t)}
                    data-testid={`filter-type-${t}`}
                    className={[
                      "px-3 py-1 rounded-full text-xs font-medium transition-colors border",
                      eventTypeFilter === t
                        ? "bg-primary text-primary-foreground border-primary"
                        : "bg-background text-muted-foreground border-border hover:border-primary hover:text-foreground",
                    ].join(" ")}
                  >
                    {t.charAt(0).toUpperCase() + t.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {/* Course filter */}
            {uniqueCourses.length > 0 && (
              <div className="flex items-center gap-2 flex-wrap">
                <span className="text-xs font-medium text-muted-foreground flex items-center gap-1 w-16 shrink-0">
                  <MapPin className="w-3 h-3" />
                  Course
                </span>
                <Select value={courseFilter} onValueChange={setCourseFilter}>
                  <SelectTrigger
                    className="h-7 text-xs w-auto min-w-[160px] max-w-[260px]"
                    data-testid="filter-course"
                  >
                    <SelectValue placeholder="All courses" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All courses</SelectItem>
                    {uniqueCourses.map((c) => (
                      <SelectItem key={c} value={c}>
                        {c}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {/* Date range */}
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-medium text-muted-foreground flex items-center gap-1 w-16 shrink-0">
                <Calendar className="w-3 h-3" />
                Dates
              </span>
              <div className="flex items-center gap-2 flex-wrap">
                <Input
                  type="date"
                  value={dateFrom}
                  onChange={(e) => setDateFrom(e.target.value)}
                  className="h-7 text-xs w-36"
                  data-testid="filter-date-from"
                />
                <span className="text-xs text-muted-foreground">to</span>
                <Input
                  type="date"
                  value={dateTo}
                  onChange={(e) => setDateTo(e.target.value)}
                  className="h-7 text-xs w-36"
                  data-testid="filter-date-to"
                />
              </div>
            </div>

            {/* Reset */}
            {isFiltered && (
              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={resetFilters}
                  data-testid="button-reset-filters"
                  className="flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                >
                  <X className="w-3 h-3" />
                  Reset to defaults
                </button>
              </div>
            )}
          </div>

          {/* Events list */}
          {loadingEvents ? (
            <Skeleton className="h-32 w-full" />
          ) : filteredEvents.length > 0 ? (
            <div className="space-y-2">
              {filteredEvents.map((e) => (
                <Card
                  key={e.id}
                  className="hover:bg-muted/30 transition-colors"
                  data-testid={`event-${e.id}`}
                >
                  <CardContent className="py-3 px-4 flex items-center gap-3">
                    <Link
                      href={`/league/${params.id}/event/${e.id}`}
                      className="flex-1 min-w-0"
                    >
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-medium text-sm">{e.name}</span>
                        {(e as any).isTeamEvent && (
                          <Badge variant="outline" className="text-[10px] border-blue-400 text-blue-600 dark:text-blue-400 flex items-center gap-0.5 py-0 px-1">
                            <Users className="w-2.5 h-2.5" />
                            Doubles
                          </Badge>
                        )}
                      </div>
                      <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                        {e.date && (
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3 h-3" />
                            {new Date(e.date).toLocaleDateString()}
                          </span>
                        )}
                        {e.courseName && (
                          <span className="flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {e.courseName}
                          </span>
                        )}
                      </div>
                    </Link>
                    <div className="flex items-center gap-2 shrink-0">
                      {e.isFinished && e.resultCount > 0 && (
                        <Badge variant="outline" className="text-[10px]">
                          {e.resultCount} results
                        </Badge>
                      )}
                      <Badge
                        variant={e.isFinished ? "default" : "secondary"}
                        className="text-[10px]"
                      >
                        {e.isFinished ? "Final" : "Upcoming"}
                      </Badge>
                      {e.udiscEventPath && (
                        <a
                          href={`https://udisc.com${e.udiscEventPath}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-muted-foreground hover:text-primary transition-colors p-1"
                          data-testid={`event-udisc-link-${e.id}`}
                          title="View event on UDisc"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      )}
                      <Link
                        href={`/league/${params.id}/event/${e.id}`}
                        className="text-muted-foreground p-1"
                      >
                        <ChevronRight className="w-4 h-4" />
                      </Link>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : (
            <div className="py-8 text-center">
              <Calendar className="w-8 h-8 mx-auto text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground">
                {events && events.length > 0
                  ? "No events match the current filters."
                  : "No events found."}
              </p>
              {events && events.length > 0 && isFiltered && (
                <button
                  onClick={resetFilters}
                  className="mt-2 text-xs text-primary hover:underline"
                >
                  Clear filters
                </button>
              )}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Trophy className="w-5 h-5 text-primary" />
            Season Standings
          </CardTitle>
        </CardHeader>
        <CardContent>
          <LeagueLeaderboardView leagueId={params.id} />
        </CardContent>
      </Card>
    </div>
  );
}

interface Standing {
  rank: number;
  playerId: number;
  playerName: string;
  division: string;
  eventsPlayed: number;
  points: number;
  wins: number;
  bestPosition: number | null;
  avgPosition: number;
  totalScore: number | null;
  isDnf: boolean;
  eventResults: {
    eventId: number;
    position: number;
    score: number | null;
    par: number | null;
    isDnf: boolean;
  }[];
}

interface SeriesLeaderboard {
  events: {
    id: number;
    name: string;
    date: string | null;
    courseName: string | null;
  }[];
  divisions: { divisionName: string; standings: Standing[] }[];
}

function formatScore(score: number | null): string {
  if (score == null) return "-";
  if (score === 0) return "E";
  if (score > 0) return `+${score}`;
  return String(score);
}

function ScoreCell({
  score,
  className,
}: {
  score: number | null;
  className?: string;
}) {
  const text = formatScore(score);
  const colorClass =
    score == null
      ? "text-muted-foreground"
      : score < 0
        ? "text-green-600 dark:text-green-400"
        : score > 0
          ? "text-red-600 dark:text-red-400"
          : "text-muted-foreground";
  return (
    <span className={`font-mono ${colorClass} ${className ?? ""}`}>{text}</span>
  );
}

function RankBadge({ rank }: { rank: number }) {
  if (rank === 1)
    return (
      <span className="flex items-center justify-center w-7 h-7 rounded-full bg-yellow-500/20 text-yellow-600 dark:text-yellow-400 font-bold text-sm">
        <Medal className="w-4 h-4" />
      </span>
    );
  if (rank === 2)
    return (
      <span className="flex items-center justify-center w-7 h-7 rounded-full bg-slate-400/20 text-slate-500 dark:text-slate-300 font-bold text-sm">
        {rank}
      </span>
    );
  if (rank === 3)
    return (
      <span className="flex items-center justify-center w-7 h-7 rounded-full bg-amber-600/20 text-amber-700 dark:text-amber-500 font-bold text-sm">
        {rank}
      </span>
    );
  return (
    <span className="flex items-center justify-center w-7 h-7 text-muted-foreground font-medium text-sm">
      {rank}
    </span>
  );
}

function DivisionStandingsTable({
  standings,
  leagueId,
  eventCount,
}: {
  standings: Standing[];
  leagueId: string;
  eventCount: number;
}) {
  return (
    <div className="space-y-3">
      <div className="overflow-x-auto">
        <table className="w-full text-sm" data-testid="leaderboard-table">
          <thead>
            <tr className="border-b border-border">
              <th className="text-left py-2 px-2 font-medium text-muted-foreground w-10">
                Rank
              </th>
              <th className="text-left py-2 px-2 font-medium text-muted-foreground">
                Player
              </th>
              <th className="text-right py-2 px-2 font-medium text-muted-foreground">
                <span className="flex items-center justify-end gap-1">
                  <Star className="w-3 h-3" />
                  Pts
                </span>
              </th>
              <th className="text-right py-2 px-2 font-medium text-muted-foreground">
                Played
              </th>
              <th className="text-right py-2 px-2 font-medium text-muted-foreground">
                Wins
              </th>
              <th className="text-right py-2 px-2 font-medium text-muted-foreground">
                Best
              </th>
              <th className="text-right py-2 px-2 font-medium text-muted-foreground hidden sm:table-cell">
                Avg
              </th>
            </tr>
          </thead>
          <tbody>
            {standings.map((s) => (
              <tr
                key={s.playerId}
                className="border-b border-border/50 hover:bg-muted/20 transition-colors"
                data-testid={`standing-${s.playerId}`}
              >
                <td className="py-2.5 px-2">
                  <RankBadge rank={s.rank} />
                </td>
                <td className="py-2.5 px-2">
                  <Link href={`/league/${leagueId}/player/${s.playerId}`}>
                    <span className="font-medium hover:text-primary transition-colors cursor-pointer">
                      {s.playerName}
                    </span>
                  </Link>
                </td>
                <td className="py-2.5 px-2 text-right font-bold text-primary">
                  {s.points}
                </td>
                <td className="py-2.5 px-2 text-right text-muted-foreground">
                  {s.eventsPlayed}
                </td>
                <td className="py-2.5 px-2 text-right">
                  {s.wins > 0 ? (
                    <span className="text-yellow-600 dark:text-yellow-400 font-medium">
                      {s.wins}
                    </span>
                  ) : (
                    <span className="text-muted-foreground">-</span>
                  )}
                </td>
                <td className="py-2.5 px-2 text-right text-muted-foreground">
                  {s.bestPosition ?? "-"}
                </td>
                <td className="py-2.5 px-2 text-right text-muted-foreground hidden sm:table-cell">
                  {s.avgPosition}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-muted-foreground">
        Points based on finishing position within division across singles events only.
        {eventCount > 0 &&
          ` ${eventCount} completed event${eventCount !== 1 ? "s" : ""}.`}
      </p>
    </div>
  );
}

function LeagueLeaderboardView({ leagueId }: { leagueId: string }) {
  const { data, isLoading } = useQuery<SeriesLeaderboard>({
    queryKey: ["/api/leagues", leagueId, "leaderboard"],
  });

  if (isLoading) {
    return (
      <div className="space-y-2">
        {[1, 2, 3, 4, 5].map((i) => (
          <Skeleton key={i} className="h-12 w-full" />
        ))}
      </div>
    );
  }

  if (!data || !data.divisions || data.divisions.length === 0) {
    return (
      <div className="py-12 text-center">
        <Trophy className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
        <p className="text-muted-foreground text-sm">
          No results yet. Check back after events are completed.
        </p>
      </div>
    );
  }

  if (data.divisions.length === 1) {
    return (
      <DivisionStandingsTable
        standings={data.divisions[0].standings}
        leagueId={leagueId}
        eventCount={data.events.length}
      />
    );
  }

  return (
    <Tabs defaultValue={data.divisions[0].divisionName}>
      <TabsList className="mb-4 flex-wrap h-auto gap-1">
        {data.divisions.map((div) => (
          <TabsTrigger
            key={div.divisionName}
            value={div.divisionName}
            data-testid={`division-tab-${div.divisionName.replace(/\s+/g, "-")}`}
            className="text-xs"
          >
            {div.divisionName}
            <Badge variant="secondary" className="ml-1.5 text-[10px] py-0 px-1">
              {div.standings.length}
            </Badge>
          </TabsTrigger>
        ))}
      </TabsList>
      {data.divisions.map((div) => (
        <TabsContent key={div.divisionName} value={div.divisionName}>
          <DivisionStandingsTable
            standings={div.standings}
            leagueId={leagueId}
            eventCount={data.events.length}
          />
        </TabsContent>
      ))}
    </Tabs>
  );
}

export function EventDetailPage() {
  const params = useParams<{ id: string; eventId: string }>();

  const { data: event } = useQuery<LeagueEvent>({
    queryKey: ["/api/events", params.eventId],
  });

  const { data: results, isLoading } = useQuery<
    (LeagueResult & { playerName: string })[]
  >({
    queryKey: ["/api/events", params.eventId, "results"],
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2 flex-wrap">
        <Link href={`/league/${params.id}`}>
          <Button variant="ghost" size="sm">
            Back
          </Button>
        </Link>
        <h1 className="text-2xl font-bold flex-1" data-testid="text-event-name">
          {event?.name || "Event"}
        </h1>
        {event?.udiscEventPath && (
          <a
            href={`https://udisc.com${event.udiscEventPath}`}
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-primary transition-colors"
            data-testid="event-udisc-url"
            title="View event on UDisc"
          >
            <ExternalLink className="w-4 h-4" />
            UDisc
          </a>
        )}
      </div>

      {event && (
        <div className="flex items-center gap-4 text-sm text-muted-foreground flex-wrap">
          {event.date && (
            <span className="flex items-center gap-1">
              <Calendar className="w-4 h-4" />
              {new Date(event.date).toLocaleDateString()}
            </span>
          )}
          {event.courseName && (
            <span className="flex items-center gap-1">
              <MapPin className="w-4 h-4" />
              {event.courseName}
            </span>
          )}
          <Badge variant={event.isFinished ? "default" : "secondary"}>
            {event.isFinished ? "Final" : "Upcoming"}
          </Badge>
          {(event as any).isTeamEvent && (
            <Badge variant="outline" className="border-blue-400 text-blue-600 dark:text-blue-400 flex items-center gap-1">
              <Users className="w-3 h-3" />
              Doubles / Team Event
            </Badge>
          )}
        </div>
      )}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg flex items-center gap-2">
            <Trophy className="w-5 h-5 text-primary" />
            Leaderboard
          </CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : results && results.length > 0 ? (
            (() => {
              const divisionGroups = results.reduce(
                (acc, r) => {
                  const div = (r as any).division || "Division 1";
                  if (!acc[div]) acc[div] = [];
                  acc[div].push(r);
                  return acc;
                },
                {} as Record<string, typeof results>,
              );
              const divNames = Object.keys(divisionGroups).sort();
              return (
                <div className="space-y-6">
                  {divNames.map((div) => (
                    <div key={div}>
                      {divNames.length > 1 && (
                        <div className="flex items-center gap-2 mb-3">
                          <h3 className="font-semibold text-sm text-primary">
                            {div}
                          </h3>
                          <div className="flex-1 h-px bg-border" />
                          <Badge variant="outline" className="text-[10px]">
                            {divisionGroups[div].length} players
                          </Badge>
                        </div>
                      )}
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b border-border">
                              <th className="text-left py-2 px-2 font-medium text-muted-foreground w-10">
                                Pos
                              </th>
                              <th className="text-left py-2 px-2 font-medium text-muted-foreground">
                                {(event as any)?.isTeamEvent ? "Team" : "Player"}
                              </th>
                              <th className="text-left py-2 px-2 font-medium text-muted-foreground hidden sm:table-cell">
                                UDisc
                              </th>
                              <th className="text-right py-2 px-2 font-medium text-muted-foreground">
                                Score
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {divisionGroups[div].map((r, i) => (
                              <tr
                                key={r.id}
                                className="border-b border-border/50 hover:bg-muted/20 transition-colors"
                                data-testid={`result-${r.id}`}
                              >
                                <td className="py-2 px-2">
                                  <RankBadge rank={r.position || i + 1} />
                                </td>
                                <td className="py-2 px-2 font-medium">
                                  <span className="flex items-center gap-2">
                                    {(r as any).linkedUserId ? (
                                      <Link
                                        href={`/user/${(r as any).linkedUserId}`}
                                        className="hover:underline text-primary"
                                        data-testid={`result-profile-link-${r.id}`}
                                      >
                                        {r.playerName}
                                      </Link>
                                    ) : (
                                      r.playerName
                                    )}
                                    {(r as any).isDnf && (
                                      <Badge
                                        variant="destructive"
                                        className="text-[9px] py-0 px-1"
                                      >
                                        DNF
                                      </Badge>
                                    )}
                                  </span>
                                </td>
                                <td className="py-2 px-2 hidden sm:table-cell">
                                  {(r as any).udiscName ? (
                                    <span
                                      className="text-muted-foreground text-xs"
                                      data-testid={`result-udisc-${r.id}`}
                                    >
                                      @{(r as any).udiscName}
                                    </span>
                                  ) : null}
                                </td>
                                <td className="py-2 px-2 text-right">
                                  <ScoreCell score={r.score} />
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()
          ) : (
            <div className="py-8 text-center">
              <Trophy className="w-8 h-8 mx-auto text-muted-foreground mb-2" />
              <p className="text-sm text-muted-foreground">
                {event?.isFinished
                  ? "No results posted for this event."
                  : "Results will appear here after the event."}
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

export function PlayerPage() {
  const params = useParams<{ id: string; playerId: string }>();

  const { data: player } = useQuery<LeaguePlayer>({
    queryKey: ["/api/players", params.playerId],
  });

  const { data: results, isLoading } = useQuery<
    (LeagueResult & { eventName: string; eventDate: string })[]
  >({
    queryKey: ["/api/players", params.playerId, "results"],
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Link href={`/league/${params.id}`}>
          <Button variant="ghost" size="sm">
            Back
          </Button>
        </Link>
        <h1 className="text-2xl font-bold" data-testid="text-player-name">
          {player?.name || "Player"}
        </h1>
      </div>

      {player?.udiscName && (
        <Badge variant="outline">UDisc: {player.udiscName}</Badge>
      )}

      {results && results.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          <Card>
            <CardContent className="py-3 text-center">
              <div className="text-2xl font-bold text-primary">
                {results.length}
              </div>
              <div className="text-xs text-muted-foreground mt-0.5">Events</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="py-3 text-center">
              <div className="text-2xl font-bold text-yellow-600 dark:text-yellow-400">
                {results.filter((r) => r.position === 1).length}
              </div>
              <div className="text-xs text-muted-foreground mt-0.5">Wins</div>
            </CardContent>
          </Card>
          <Card>
            <CardContent className="py-3 text-center">
              <div className="text-2xl font-bold">
                {results.length > 0
                  ? Math.round(
                      (results.reduce((a, r) => a + (r.position || 1), 0) /
                        results.length) *
                        10,
                    ) / 10
                  : "-"}
              </div>
              <div className="text-xs text-muted-foreground mt-0.5">
                Avg Pos
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Event Results</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton className="h-32 w-full" />
          ) : results && results.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th className="text-left py-2 px-2 font-medium text-muted-foreground">
                      Event
                    </th>
                    <th className="text-left py-2 px-2 font-medium text-muted-foreground">
                      Date
                    </th>
                    <th className="text-right py-2 px-2 font-medium text-muted-foreground">
                      Pos
                    </th>
                    <th className="text-right py-2 px-2 font-medium text-muted-foreground">
                      Score
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {results.map((r) => (
                    <tr
                      key={r.id}
                      className="border-b border-border/50 hover:bg-muted/20 transition-colors"
                    >
                      <td className="py-2 px-2">{r.eventName}</td>
                      <td className="py-2 px-2 text-muted-foreground">
                        {r.eventDate
                          ? new Date(r.eventDate).toLocaleDateString()
                          : "-"}
                      </td>
                      <td className="py-2 px-2 text-right font-medium">
                        {r.position ?? "-"}
                      </td>
                      <td className="py-2 px-2 text-right">
                        <ScoreCell score={r.score} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">
              No results recorded yet.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
