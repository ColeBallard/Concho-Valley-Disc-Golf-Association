import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  Users,
  Award,
  ExternalLink,
  Globe,
  Mail,
  UserPlus,
} from "lucide-react";
import { SiFacebook } from "react-icons/si";
import { Link } from "wouter";
import type { ClubOfficer, ClubSponsor } from "@shared/schema";

type ClubInfoWithBylaws = {
  id: number;
  summary: string;
  updatedAt?: string | null;
};

export default function ClubPage() {
  const { data: membershipStatus } = useQuery<{ hasMembership: boolean }>({
    queryKey: ["/api/membership/status"],
  });
  const isMember = membershipStatus?.hasMembership ?? false;

  const { data: info, isLoading: loadingInfo } = useQuery<ClubInfoWithBylaws>({
    queryKey: ["/api/club/info"],
  });

  const { data: officers, isLoading: loadingOfficers } = useQuery<
    ClubOfficer[]
  >({
    queryKey: ["/api/club/officers"],
  });

  const { data: sponsors, isLoading: loadingSponsors } = useQuery<
    ClubSponsor[]
  >({
    queryKey: ["/api/club/sponsors"],
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Users className="w-7 h-7 text-primary" />
        <h1 className="text-2xl font-bold" data-testid="text-club-title">
          Club Info
        </h1>
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg">About CVDGA</CardTitle>
        </CardHeader>
        <CardContent>
          {loadingInfo ? (
            <Skeleton className="h-20 w-full" />
          ) : info ? (
            <p
              className="text-sm whitespace-pre-wrap"
              data-testid="text-club-summary"
            >
              {info.summary}
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              Club information coming soon.
            </p>
          )}
          <div className="flex flex-wrap items-center gap-4 mt-4 pt-3 border-t border-border">
            <a
              href="https://www.facebook.com/share/g/15oDHsR3An/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-foreground flex items-center gap-1.5 hover:underline"
              data-testid="link-facebook"
            >
              <SiFacebook className="w-4 h-4" />
              Facebook
            </a>
            <a
              href="http://www.conchovalleydiscgolf.iwarp.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-sm text-foreground flex items-center gap-1.5 hover:underline"
              data-testid="link-old-website"
            >
              <Globe className="w-4 h-4" />
              Old Website
            </a>
          </div>
        </CardContent>
      </Card>

      {!isMember && (
        <Link href="/membership">
          <div
            className="group cursor-pointer rounded-md border-2 border-blue-600/30 bg-blue-600/5 hover:bg-blue-600/10 hover:border-blue-600/50 transition-colors p-5 flex items-center justify-between gap-4 mt-4"
            data-testid="cta-membership-club"
          >
            <div className="flex items-center gap-4">
              <div className="w-10 h-10 rounded-full bg-blue-600/15 flex items-center justify-center shrink-0">
                <UserPlus className="w-5 h-5 text-blue-600" />
              </div>
              <div>
                <div className="font-semibold text-sm group-hover:text-blue-600 transition-colors">
                  Interested in Joining CVDGA?
                </div>
                <p className="text-xs text-muted-foreground mt-0.5">
                  Become a member today!
                </p>
              </div>
            </div>
            <Badge className="shrink-0 bg-blue-600 hover:bg-blue-700" data-testid="badge-apply-now">
              Register Now →
            </Badge>
          </div>
        </Link>
      )}

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Mail className="w-5 h-5 text-primary" />
            Contact Us
          </CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-sm text-muted-foreground mb-2">
            Have a question or want to get in touch? Reach us at:
          </p>
          <a
            href="mailto:cvdga@protonmail.com"
            className="text-sm text-primary flex items-center gap-1.5 hover:underline"
            data-testid="link-contact-email"
          >
            cvdga@protonmail.com
          </a>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-lg">
            <Award className="w-5 h-5 text-primary" />
            Officers
          </CardTitle>
        </CardHeader>
        <CardContent>
          {loadingOfficers ? (
            <div className="grid sm:grid-cols-2 gap-4">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="flex items-center gap-3">
                  <Skeleton className="w-12 h-12 rounded-full" />
                  <div>
                    <Skeleton className="h-4 w-24 mb-1" />
                    <Skeleton className="h-3 w-16" />
                  </div>
                </div>
              ))}
            </div>
          ) : officers && officers.length > 0 ? (
            <div className="grid sm:grid-cols-2 gap-4">
              {officers.map((o) => {
                const cardContent = (
                  <div
                    className={`flex items-start gap-3 p-3 rounded-md bg-muted/30 ${o.userId ? "cursor-pointer hover:bg-muted/50 transition-colors" : ""}`}
                    data-testid={`officer-${o.id}`}
                  >
                    <Avatar className="w-12 h-12 shrink-0">
                      <AvatarImage src={o.imageUrl || undefined} alt={o.name} />
                      <AvatarFallback className="bg-primary/10 text-primary font-bold">
                        {o.name
                          .split(" ")
                          .map((n) => n[0])
                          .join("")}
                      </AvatarFallback>
                    </Avatar>
                    <div>
                      <div className="font-medium text-sm">{o.name}</div>
                      <Badge variant="outline" className="text-[10px] mt-0.5">
                        {o.position}
                      </Badge>
                      {o.bio && (
                        <p className="text-xs text-muted-foreground mt-1">
                          {o.bio}
                        </p>
                      )}
                    </div>
                  </div>
                );
                return o.userId ? (
                  <Link
                    key={o.id}
                    href={`/user/${o.userId}`}
                    data-testid={`link-officer-profile-${o.id}`}
                  >
                    {cardContent}
                  </Link>
                ) : (
                  <div key={o.id}>{cardContent}</div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">
              Officer information coming soon.
            </p>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Sponsors</CardTitle>
        </CardHeader>
        <CardContent>
          {loadingSponsors ? (
            <div className="grid sm:grid-cols-2 gap-4">
              {[1, 2].map((i) => (
                <Skeleton key={i} className="h-16 w-full" />
              ))}
            </div>
          ) : sponsors && sponsors.length > 0 ? (
            <div className="grid sm:grid-cols-2 gap-4">
              {sponsors.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center gap-3 p-3 rounded-md bg-muted/30"
                  data-testid={`sponsor-${s.id}`}
                >
                  {s.logoUrl ? (
                    <img
                      src={s.logoUrl}
                      alt={s.name}
                      className="w-12 h-12 object-contain rounded"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded bg-primary/10 flex items-center justify-center text-primary font-bold text-lg">
                      {s.name[0]}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="font-medium text-sm">{s.name}</div>
                    {s.description && (
                      <p className="text-xs text-muted-foreground truncate">
                        {s.description}
                      </p>
                    )}
                    {s.websiteUrl && (
                      <a
                        href={s.websiteUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-xs text-primary flex items-center gap-1 mt-0.5"
                      >
                        <ExternalLink className="w-3 h-3" />
                        Visit Website
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">
              No sponsors listed yet.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
