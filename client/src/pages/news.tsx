import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Newspaper, Calendar, User } from "lucide-react";
import type { AnnouncementWithAuthor } from "@shared/schema";

export default function NewsPage() {
  const { data: announcements, isLoading } = useQuery<AnnouncementWithAuthor[]>({
    queryKey: ["/api/announcements"],
  });

  const typeLabel = (type: string | null) => {
    if (type === "event_result") return "Event Result";
    if (type === "event_notification") return "Upcoming Event";
    return "Announcement";
  };

  const typeColor = (type: string | null) => {
    if (type === "event_result") return "default" as const;
    if (type === "event_notification") return "secondary" as const;
    return "outline" as const;
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Newspaper className="w-7 h-7 text-primary" />
        <h1 className="text-2xl font-bold" data-testid="text-news-title">News & Announcements</h1>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardContent className="py-4">
                <Skeleton className="h-5 w-1/2 mb-2" />
                <Skeleton className="h-16 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : announcements && announcements.length > 0 ? (
        <div className="space-y-4">
          {announcements.map((a) => (
            <Card key={a.id} data-testid={`news-item-${a.id}`}>
              <CardHeader className="pb-2">
                <div className="flex items-start justify-between gap-3 flex-wrap">
                  <div className="flex items-center gap-2 flex-wrap">
                    <Badge variant={typeColor(a.type)} className="text-[10px]">
                      {typeLabel(a.type)}
                    </Badge>
                    <CardTitle className="text-lg">{a.title}</CardTitle>
                  </div>
                  <div className="flex items-center gap-2 text-xs text-muted-foreground shrink-0">
                    {a.authorDisplay && (
                      <span className="flex items-center gap-1" data-testid={`text-author-${a.id}`}>
                        <User className="w-3.5 h-3.5" />
                        {a.authorDisplay}
                      </span>
                    )}
                    <span className="flex items-center gap-1">
                      <Calendar className="w-3.5 h-3.5" />
                      {a.createdAt && new Date(a.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              </CardHeader>
              <CardContent>
                {a.imageUrl && (
                  <figure className="mb-3">
                    <img
                      src={a.imageUrl}
                      alt={a.imageCaption || a.title}
                      className="w-full max-h-64 object-cover rounded-md"
                      data-testid={`img-news-${a.id}`}
                    />
                    {a.imageCaption && (
                      <figcaption className="text-xs text-muted-foreground mt-1 italic" data-testid={`caption-news-${a.id}`}>
                        {a.imageCaption}
                      </figcaption>
                    )}
                  </figure>
                )}
                <p className="text-sm whitespace-pre-wrap">{a.content}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <Newspaper className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">No announcements yet. Check back soon!</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
