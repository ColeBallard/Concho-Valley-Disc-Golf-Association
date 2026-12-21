import { useQuery } from "@tanstack/react-query";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { Link, useSearch } from "wouter";
import { Search, MessageSquare, Newspaper, BookOpen } from "lucide-react";

type SearchResult = {
  type: "thread" | "announcement" | "history";
  id: number;
  title: string;
  snippet: string;
  date?: string;
};

export default function SearchPage() {
  const searchParams = useSearch();
  const q = new URLSearchParams(searchParams).get("q") || "";

  const { data: results, isLoading } = useQuery<SearchResult[]>({
    queryKey: ["/api/search", q],
    enabled: q.length > 0,
  });

  const icon = (type: string) => {
    if (type === "thread") return <MessageSquare className="w-4 h-4" />;
    if (type === "announcement") return <Newspaper className="w-4 h-4" />;
    return <BookOpen className="w-4 h-4" />;
  };

  const link = (r: SearchResult) => {
    if (r.type === "thread") return `/forums/${r.id}`;
    if (r.type === "announcement") return "/news";
    return "/history";
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Search className="w-7 h-7 text-primary" />
        <h1 className="text-2xl font-bold" data-testid="text-search-title">
          Search Results {q && <span className="text-muted-foreground font-normal">for "{q}"</span>}
        </h1>
      </div>

      {!q ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Search className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">Enter a search term to get started.</p>
          </CardContent>
        </Card>
      ) : isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Card key={i}><CardContent className="py-3"><Skeleton className="h-10 w-full" /></CardContent></Card>
          ))}
        </div>
      ) : results && results.length > 0 ? (
        <div className="space-y-2">
          {results.map((r, i) => (
            <Link key={`${r.type}-${r.id}-${i}`} href={link(r)}>
              <Card className="cursor-pointer hover:bg-muted/30 transition-colors" data-testid={`search-result-${i}`}>
                <CardContent className="py-3 px-4">
                  <div className="flex items-start gap-3">
                    <div className="mt-0.5 text-muted-foreground">{icon(r.type)}</div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <Badge variant="outline" className="text-[10px] shrink-0">{r.type}</Badge>
                        <span className="text-sm font-medium truncate">{r.title}</span>
                      </div>
                      <p className="text-xs text-muted-foreground mt-0.5 line-clamp-2">{r.snippet}</p>
                    </div>
                  </div>
                </CardContent>
              </Card>
            </Link>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <Search className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">No results found for "{q}".</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
