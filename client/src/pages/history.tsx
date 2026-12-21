import { useState, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Card, CardContent } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { BookOpen, Calendar, Pencil, Trash2, Loader2 } from "lucide-react";
import type { HistoryEvent } from "@shared/schema";
import { ImageUpload } from "@/components/image-upload";

export default function HistoryPage() {
  const [selectedYear, setSelectedYear] = useState<string>("");
  const { isHistorian } = useAuth();
  const { toast } = useToast();

  const [editingId, setEditingId] = useState<number | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editImageUrl, setEditImageUrl] = useState("");
  const [editImageCaption, setEditImageCaption] = useState("");

  const { data: years } = useQuery<number[]>({
    queryKey: ["/api/history/years"],
  });

  const effectiveYear = selectedYear || (years && years.length > 0 ? String(years[0]) : "");

  useEffect(() => {
    if (years && years.length > 0 && !selectedYear) {
      setSelectedYear(String(years[0]));
    }
  }, [years, selectedYear]);

  const { data: events, isLoading } = useQuery<HistoryEvent[]>({
    queryKey: ["/api/history", effectiveYear],
    enabled: !!effectiveYear,
  });

  const updateEvent = useMutation({
    mutationFn: async ({ id, ...data }: { id: number; title: string; description: string; imageUrl: string | null; imageCaption: string | null }) => {
      await apiRequest("PATCH", `/api/admin/history/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/history", effectiveYear] });
      queryClient.invalidateQueries({ queryKey: ["/api/history/years"] });
      setEditingId(null);
      toast({ title: "Event updated!" });
    },
    onError: (err: Error) => toast({ title: "Error", description: err.message, variant: "destructive" }),
  });

  const deleteEvent = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/admin/history/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/history", effectiveYear] });
      queryClient.invalidateQueries({ queryKey: ["/api/history/years"] });
      toast({ title: "Event deleted" });
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <div className="flex items-center gap-3">
          <BookOpen className="w-7 h-7 text-primary" />
          <h1 className="text-2xl font-bold" data-testid="text-history-title">Club History</h1>
        </div>
        <div className="flex items-center gap-2">
          {years && years.length > 0 && (
            <Select value={effectiveYear} onValueChange={setSelectedYear}>
              <SelectTrigger className="w-32" data-testid="select-year">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {years.map((y) => (
                  <SelectItem key={String(y)} value={String(y)}>{y}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      </div>

      <div className="text-center py-2">
        <h2 className="text-xl font-bold text-primary" data-testid="text-selected-year">
          {effectiveYear} Highlights
        </h2>
      </div>

      {isLoading ? (
        <div className="space-y-4">
          {[1, 2, 3].map((i) => (
            <Card key={i}>
              <CardContent className="py-4">
                <Skeleton className="h-5 w-1/3 mb-2" />
                <Skeleton className="h-16 w-full" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : events && events.length > 0 ? (
        <div className="space-y-4">
          {events.map((e) => (
            <Card key={e.id} data-testid={`history-event-${e.id}`}>
              <CardContent className="py-4">
                <div className="flex items-start gap-4">
                  <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
                    <Calendar className="w-5 h-5 text-primary" />
                  </div>
                  <div className="flex-1 min-w-0">
                    {editingId === e.id ? (
                      <div className="space-y-3">
                        <div>
                          <Label>Title</Label>
                          <Input value={editTitle} onChange={(ev) => setEditTitle(ev.target.value)} data-testid={`input-edit-history-title-${e.id}`} />
                        </div>
                        <div>
                          <Label>Description</Label>
                          <Textarea value={editDescription} onChange={(ev) => setEditDescription(ev.target.value)} rows={3} data-testid={`input-edit-history-desc-${e.id}`} />
                        </div>
                        <ImageUpload value={editImageUrl || null} onChange={(val) => setEditImageUrl(val || "")} testId={`input-edit-history-image-${e.id}`} />
                        {editImageUrl && (
                          <Input placeholder="Image label (optional)" value={editImageCaption} onChange={(ev) => setEditImageCaption(ev.target.value)} data-testid={`input-edit-history-caption-${e.id}`} />
                        )}
                        <div className="flex items-center gap-2 justify-end">
                          <Button variant="ghost" size="sm" onClick={() => setEditingId(null)} data-testid={`button-cancel-edit-history-${e.id}`}>Cancel</Button>
                          <Button
                            size="sm"
                            disabled={!editTitle.trim() || !editDescription.trim() || updateEvent.isPending}
                            onClick={() => updateEvent.mutate({ id: e.id, title: editTitle.trim(), description: editDescription.trim(), imageUrl: editImageUrl || null, imageCaption: editImageCaption || null })}
                            data-testid={`button-save-edit-history-${e.id}`}
                          >
                            {updateEvent.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : null}
                            Save
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <h3 className="font-bold text-base">{e.title}</h3>
                        <p className="text-sm text-muted-foreground mt-1 whitespace-pre-wrap">{e.description}</p>
                        {e.imageUrl && (
                          <figure className="mt-3">
                            <img
                              src={e.imageUrl}
                              alt={e.imageCaption || e.title}
                              className="rounded-md max-h-48 object-cover"
                              data-testid={`img-history-${e.id}`}
                            />
                            {e.imageCaption && (
                              <figcaption className="text-xs text-muted-foreground mt-1 italic" data-testid={`caption-history-${e.id}`}>
                                {e.imageCaption}
                              </figcaption>
                            )}
                          </figure>
                        )}
                      </>
                    )}
                  </div>
                  {isHistorian && editingId !== e.id && (
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setEditingId(e.id);
                          setEditTitle(e.title);
                          setEditDescription(e.description);
                          setEditImageUrl(e.imageUrl || "");
                          setEditImageCaption(e.imageCaption || "");
                        }}
                        data-testid={`button-edit-history-${e.id}`}
                      >
                        <Pencil className="w-4 h-4 text-muted-foreground" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => deleteEvent.mutate(e.id)}
                        data-testid={`button-delete-history-${e.id}`}
                      >
                        <Trash2 className="w-4 h-4 text-destructive" />
                      </Button>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="py-12 text-center">
            <BookOpen className="w-10 h-10 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground">No historical events recorded{effectiveYear ? ` for ${effectiveYear}` : ""}.</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
