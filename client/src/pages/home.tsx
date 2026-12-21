import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import {
  Calendar,
  MapPin,
  MessageSquare,
  Newspaper,
  Trophy,
  UserPlus,
} from "lucide-react";
import type { AnnouncementWithAuthor, ForumThread } from "@shared/schema";

type UpcomingEvent = {
  id: number;
  name: string;
  date: string | null;
  courseName: string | null;
  leagueId: number;
  leagueName: string;
  udiscEventPath?: string | null;
};

export default function Home() {
  const { data: membershipStatus } = useQuery<{ hasMembership: boolean }>({
    queryKey: ["/api/membership/status"],
  });
  const isMember = membershipStatus?.hasMembership ?? false;

  const { data: announcements, isLoading: loadingAnnouncements } = useQuery<
    AnnouncementWithAuthor[]
  >({
    queryKey: ["/api/announcements"],
  });

  const { data: recentThreads, isLoading: loadingThreads } = useQuery<
    (ForumThread & { author: string; commentCount: number })[]
  >({
    queryKey: ["/api/forums/recent"],
  });

  const { data: upcomingEvents, isLoading: loadingEvents } = useQuery<
    UpcomingEvent[]
  >({
    queryKey: ["/api/events/upcoming"],
  });

  return (
    <div className="space-y-6">
      <div className="text-center py-8 bg-gradient-to-b from-primary/10 to-transparent rounded-md border-2 border-primary/20">
        <div
          className="text-4xl font-bold mb-2 text-primary"
          data-testid="text-site-title"
        >
          Welcome to CVDGA
        </div>
        <p
          className="text-muted-foreground max-w-lg mx-auto"
          data-testid="text-site-tagline"
        >
          The official home of the Concho Valley Disc Golf Association. Join the
          community and grow the sport in San Angelo, Texas!
        </p>
      </div>

      {!isMember && (
        <Link href="/membership">
          <div
            className="group cursor-pointer rounded-md border-2 border-blue-600/30 bg-blue-600/5 hover:bg-blue-600/10 hover:border-blue-600/50 transition-colors p-5 flex items-center justify-between gap-4 mt-4"
            data-testid="cta-membership-home"
          >
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-blue-600/15 flex items-center justify-center shrink-0">
                <UserPlus className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <div className="font-semibold text-sm group-hover:text-blue-600 transition-colors">
                  Become a CVDGA Member
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Join and get a CVDGA shirt!
                </p>
              </div>
            </div>
            <Badge className="shrink-0 bg-blue-600 hover:bg-blue-700" data-testid="badge-join-now">
              Register Now →
            </Badge>
          </div>
        </Link>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Newspaper className="w-5 h-5 text-primary" />
              Latest Announcements
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loadingAnnouncements ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-full" />
                  </div>
                ))}
              </div>
            ) : announcements && announcements.length > 0 ? (
              <div className="space-y-3">
                {announcements.slice(0, 5).map((a) => (
                  <Link key={a.id} href="/news">
                    <div
                      className="group cursor-pointer p-2 rounded-md hover:bg-muted/50 transition-colors"
                      data-testid={`announcement-${a.id}`}
                    >
                      <div className="flex items-start gap-2">
                        <Badge
                          variant="outline"
                          className="text-[10px] shrink-0 mt-0.5"
                        >
                          {a.type === "event_result"
                            ? "Result"
                            : a.type === "event_notification"
                              ? "Event"
                              : "News"}
                        </Badge>
                        <div className="min-w-0">
                          <div className="text-sm font-medium truncate group-hover:text-primary transition-colors">
                            {a.title}
                          </div>
                          <div className="text-xs text-muted-foreground mt-0.5">
                            {a.authorDisplay && (
                              <span data-testid={`text-author-home-${a.id}`}>
                                {a.authorDisplay} ·{" "}
                              </span>
                            )}
                            {a.createdAt &&
                              new Date(a.createdAt).toLocaleDateString()}
                          </div>
                        </div>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">
                No announcements yet.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-lg">
              <MessageSquare className="w-5 h-5 text-primary" />
              Recent Forum Activity
            </CardTitle>
          </CardHeader>
          <CardContent>
            {loadingThreads ? (
              <div className="space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="space-y-2">
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-3 w-1/2" />
                  </div>
                ))}
              </div>
            ) : recentThreads && recentThreads.length > 0 ? (
              <div className="space-y-3">
                {recentThreads.slice(0, 5).map((t) => (
                  <Link key={t.id} href={`/forums/${t.id}`}>
                    <div
                      className="group cursor-pointer p-2 rounded-md hover:bg-muted/50 transition-colors"
                      data-testid={`thread-preview-${t.id}`}
                    >
                      <div className="text-sm font-medium truncate group-hover:text-primary transition-colors">
                        {t.title}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-xs text-muted-foreground">
                          by {t.author}
                        </span>
                        <span className="text-xs text-muted-foreground flex items-center gap-0.5">
                          <MessageSquare className="w-3 h-3" />
                          {t.commentCount}
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            ) : (
              <p className="text-sm text-muted-foreground text-center py-4">
                No forum activity yet. Log in to start a discussion!
              </p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Calendar className="w-5 h-5 text-primary" />
            Upcoming Events
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loadingEvents ? (
            <div className="space-y-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="space-y-2">
                  <Skeleton className="h-4 w-3/4" />
                  <Skeleton className="h-3 w-1/2" />
                </div>
              ))}
            </div>
          ) : upcomingEvents && upcomingEvents.length > 0 ? (
            <div className="grid sm:grid-cols-2 md:grid-cols-3 gap-3">
              {upcomingEvents.map((event) => {
                const cardContent = (
                  <div
                    className="group cursor-pointer p-3 rounded-md border hover:bg-muted/50 hover:border-primary/40 transition-colors"
                    data-testid={`upcoming-event-${event.id}`}
                  >
                    <div className="text-sm font-medium truncate group-hover:text-primary transition-colors">
                      {event.name}
                    </div>
                    <div className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                      <Calendar className="w-3 h-3 shrink-0" />
                      {event.date
                        ? new Date(event.date).toLocaleDateString(undefined, {
                            weekday: "short",
                            month: "short",
                            day: "numeric",
                          })
                        : "TBD"}
                    </div>
                    {event.courseName && (
                      <div className="text-xs text-muted-foreground mt-0.5 flex items-center gap-1">
                        <MapPin className="w-3 h-3 shrink-0" />
                        <span className="truncate">{event.courseName}</span>
                      </div>
                    )}
                    <Badge variant="outline" className="text-[10px] mt-2">
                      {event.leagueName}
                    </Badge>
                  </div>
                );
                return event.udiscEventPath ? (
                  <a
                    key={event.id}
                    href={`https://udisc.com${event.udiscEventPath}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block"
                  >
                    {cardContent}
                  </a>
                ) : (
                  <Link key={event.id} href={`/league/${event.leagueId}`}>
                    {cardContent}
                  </Link>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">
              No upcoming events scheduled. Check back soon!
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
