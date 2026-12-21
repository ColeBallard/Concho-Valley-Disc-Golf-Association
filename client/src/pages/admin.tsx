import { useState, useMemo, useRef } from "react";
import {
  DndContext,
  DragOverlay,
  useDraggable,
  useDroppable,
  type DragEndEvent,
} from "@dnd-kit/core";
import { CSS } from "@dnd-kit/utilities";
import { useAuth } from "@/hooks/use-auth";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Link } from "wouter";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  Shield,
  Newspaper,
  Users,
  BookOpen,
  Trophy,
  Activity,
  Loader2,
  Trash2,
  Plus,
  Ban,
  Pencil,
  ArrowUp,
  ArrowDown,
  X,
  Check,
  UserIcon,
  DollarSign,
  Tag,
  Upload,
  Eraser,
  Kanban,
  Calendar,
  ChevronDown,
  GripVertical,
  CheckSquare,
  Square,
  MoveRight,
  Palette,
  UserPlus,
  UserMinus,
  Paperclip,
  Download,
  Settings2,
  RefreshCw,
} from "lucide-react";
import type {
  Announcement,
  ClubOfficer,
  ClubSponsor,
  HistoryEvent,
  ScrapeLogEntry,
  User,
  Transaction,
  LeagueEvent,
  TransactionCategory,
  KanbanBucketWithItems,
  KanbanItemWithDetails,
  KanbanLabel,
  KanbanAttachment,
  MembershipApplication,
  ShirtInventoryItem,
} from "@shared/schema";
import { ImageUpload } from "@/components/image-upload";
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

export default function AdminPage() {
  const { isAdmin, isAuthenticated, isSuperAdmin } = useAuth();

  if (!isAuthenticated || !isAdmin) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <Shield className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
          <p className="text-muted-foreground">
            Access denied. Admin privileges required.
          </p>
          <Link href="/">
            <Button variant="ghost" className="mt-4">
              Go Home
            </Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Shield className="w-7 h-7 text-primary" />
        <h1 className="text-2xl font-bold" data-testid="text-admin-title">
          Admin Panel
        </h1>
      </div>

      <Tabs defaultValue="announcements">
        <TabsList
          className="flex flex-wrap gap-1 h-auto"
          data-testid="admin-tabs"
        >
          <TabsTrigger value="announcements">
            <Newspaper className="w-4 h-4 mr-1" />
            Announcements
          </TabsTrigger>
          {isSuperAdmin && (
            <TabsTrigger value="club">
              <Users className="w-4 h-4 mr-1" />
              Club Info
            </TabsTrigger>
          )}
          <TabsTrigger value="membership">
            <UserPlus className="w-4 h-4 mr-1" />
            Membership
          </TabsTrigger>
          <TabsTrigger value="history">
            <BookOpen className="w-4 h-4 mr-1" />
            History
          </TabsTrigger>
          <TabsTrigger value="users">
            <UserIcon className="w-4 h-4 mr-1" />
            Users
          </TabsTrigger>
          <TabsTrigger value="leagues">
            <Trophy className="w-4 h-4 mr-1" />
            Leagues
          </TabsTrigger>
          <TabsTrigger value="transactions">
            <DollarSign className="w-4 h-4 mr-1" />
            Transactions
          </TabsTrigger>
          <TabsTrigger value="kanban" data-testid="tab-kanban">
            <Kanban className="w-4 h-4 mr-1" />
            Action Items
          </TabsTrigger>
        </TabsList>

        <TabsContent value="announcements">
          <AnnouncementsAdmin />
        </TabsContent>
        <TabsContent value="club">
          <ClubAdmin />
        </TabsContent>
        <TabsContent value="membership">
          <MembershipAdmin />
        </TabsContent>
        <TabsContent value="history">
          <HistoryAdmin />
        </TabsContent>
        <TabsContent value="users">
          <UsersAdmin />
        </TabsContent>
        <TabsContent value="leagues">
          <LeaguesAdmin />
        </TabsContent>
        <TabsContent value="transactions">
          <TransactionsAdmin />
        </TabsContent>
        <TabsContent value="kanban">
          <KanbanAdmin />
        </TabsContent>
      </Tabs>
    </div>
  );
}

function AnnouncementsAdmin() {
  const { toast } = useToast();
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [imageCaption, setImageCaption] = useState("");

  const { data: announcements, isLoading } = useQuery<Announcement[]>({
    queryKey: ["/api/announcements"],
  });

  const create = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/admin/announcements", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/announcements"] });
      setTitle("");
      setContent("");
      setImageUrl("");
      setImageCaption("");
      toast({ title: "Announcement created!" });
    },
    onError: (err: Error) =>
      toast({
        title: "Error",
        description: err.message,
        variant: "destructive",
      }),
  });

  const del = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/admin/announcements/${id}`);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["/api/announcements"] }),
  });

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Create Announcement</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input
            placeholder="Title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            data-testid="input-admin-announce-title"
          />
          <Textarea
            placeholder="Content"
            value={content}
            onChange={(e) => setContent(e.target.value)}
            rows={3}
            data-testid="input-admin-announce-content"
          />
          <ImageUpload
            value={imageUrl || null}
            onChange={(val) => setImageUrl(val || "")}
            testId="input-admin-announce-image"
          />
          {imageUrl && (
            <Input
              placeholder="Image label (optional)"
              value={imageCaption}
              onChange={(e) => setImageCaption(e.target.value)}
              data-testid="input-admin-announce-caption"
            />
          )}
          <Button
            disabled={!title.trim() || !content.trim() || create.isPending}
            onClick={() =>
              create.mutate({
                title,
                content,
                imageUrl: imageUrl || null,
                imageCaption: imageCaption || null,
                type: "custom",
              })
            }
            data-testid="button-admin-create-announce"
          >
            {create.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin mr-1" />
            ) : (
              <Plus className="w-4 h-4 mr-1" />
            )}
            Create
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Existing Announcements</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <Skeleton className="h-20 w-full" />
          ) : announcements && announcements.length > 0 ? (
            <div className="space-y-2">
              {announcements.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between gap-2 p-2 rounded-md bg-muted/30"
                  data-testid={`admin-announce-${a.id}`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium truncate">
                      {a.title}
                    </div>
                    <div className="text-xs text-muted-foreground">
                      {a.createdAt &&
                        new Date(a.createdAt).toLocaleDateString()}
                    </div>
                  </div>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => del.mutate(a.id)}
                    data-testid={`button-delete-announce-${a.id}`}
                  >
                    <Trash2 className="w-4 h-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">
              None yet.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function ClubAdmin() {
  const { toast } = useToast();
  const [summary, setSummary] = useState("");
  const [officerName, setOfficerName] = useState("");
  const [officerPosition, setOfficerPosition] = useState("");
  const [officerBio, setOfficerBio] = useState("");
  const [officerUserId, setOfficerUserId] = useState<string>("none");
  const [editingOfficer, setEditingOfficer] = useState<ClubOfficer | null>(
    null,
  );
  const [editName, setEditName] = useState("");
  const [editPosition, setEditPosition] = useState("");
  const [editBio, setEditBio] = useState("");
  const [editUserId, setEditUserId] = useState<string>("");
  const [sponsorName, setSponsorName] = useState("");
  const [sponsorUrl, setSponsorUrl] = useState("");
  const [sponsorDesc, setSponsorDesc] = useState("");

  const { data: info } = useQuery<{
    summary: string;
    membershipShirtUrl?: string | null;
  }>({
    queryKey: ["/api/club/info"],
  });

  const { data: officers } = useQuery<ClubOfficer[]>({
    queryKey: ["/api/club/officers"],
  });
  const { data: sponsors } = useQuery<ClubSponsor[]>({
    queryKey: ["/api/club/sponsors"],
  });
  const { data: allUsers } = useQuery<User[]>({
    queryKey: ["/api/admin/users"],
  });

  const updateInfo = useMutation({
    mutationFn: async (s: string) => {
      await apiRequest("PUT", "/api/admin/club/info", { summary: s });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/club/info"] });
      toast({ title: "Club info updated!" });
    },
  });

  const addOfficer = useMutation({
    mutationFn: async (data: any) => {
      await apiRequest("POST", "/api/admin/club/officers", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/club/officers"] });
      setOfficerName("");
      setOfficerPosition("");
      setOfficerBio("");
      setOfficerUserId("none");
      toast({ title: "Officer added!" });
    },
  });

  const updateOfficer = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: any }) => {
      await apiRequest("PATCH", `/api/admin/club/officers/${id}`, data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/club/officers"] });
      setEditingOfficer(null);
      toast({ title: "Officer updated!" });
    },
  });

  const delOfficer = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/admin/club/officers/${id}`);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["/api/club/officers"] }),
  });

  const reorderOfficers = useMutation({
    mutationFn: async (orders: { id: number; sortOrder: number }[]) => {
      await apiRequest("PUT", "/api/admin/club/officers/reorder", { orders });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/club/officers"] });
    },
  });

  const moveOfficer = (index: number, direction: "up" | "down") => {
    if (!officers) return;
    const newIndex = direction === "up" ? index - 1 : index + 1;
    if (newIndex < 0 || newIndex >= officers.length) return;
    const orders = officers.map((o, i) => {
      if (i === index) return { id: o.id, sortOrder: newIndex };
      if (i === newIndex) return { id: o.id, sortOrder: index };
      return { id: o.id, sortOrder: i };
    });
    reorderOfficers.mutate(orders);
  };

  const startEditing = (o: ClubOfficer) => {
    setEditingOfficer(o);
    setEditName(o.name);
    setEditPosition(o.position);
    setEditBio(o.bio || "");
    setEditUserId(o.userId ? String(o.userId) : "");
  };

  const saveEdit = () => {
    if (!editingOfficer) return;
    updateOfficer.mutate({
      id: editingOfficer.id,
      data: {
        name: editName,
        position: editPosition,
        bio: editBio || null,
        userId: editUserId ? Number(editUserId) : null,
      },
    });
  };

  const getUserLabel = (userId: number | null) => {
    if (!userId || !allUsers) return null;
    const u = allUsers.find((u) => u.id === userId);
    return u ? u.displayName || u.username : null;
  };

  const addSponsor = useMutation({
    mutationFn: async (data: any) => {
      await apiRequest("POST", "/api/admin/club/sponsors", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/club/sponsors"] });
      setSponsorName("");
      setSponsorUrl("");
      setSponsorDesc("");
      toast({ title: "Sponsor added!" });
    },
  });

  const delSponsor = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/admin/club/sponsors/${id}`);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["/api/club/sponsors"] }),
  });

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Club Summary</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Textarea
            placeholder="About the club..."
            value={summary || info?.summary || ""}
            onChange={(e) => setSummary(e.target.value)}
            rows={4}
            data-testid="input-admin-club-summary"
          />
          <Button
            onClick={() => updateInfo.mutate(summary || info?.summary || "")}
            disabled={updateInfo.isPending}
            data-testid="button-admin-save-summary"
          >
            {updateInfo.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin mr-1" />
            ) : null}
            Save Summary
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Add Officer</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <Input
              placeholder="Name"
              value={officerName}
              onChange={(e) => setOfficerName(e.target.value)}
              data-testid="input-admin-officer-name"
            />
            <Input
              placeholder="Position"
              value={officerPosition}
              onChange={(e) => setOfficerPosition(e.target.value)}
              data-testid="input-admin-officer-position"
            />
          </div>
          <Input
            placeholder="Bio (optional)"
            value={officerBio}
            onChange={(e) => setOfficerBio(e.target.value)}
            data-testid="input-admin-officer-bio"
          />
          <div>
            <Label className="text-xs text-muted-foreground mb-1 block">
              Link to User Account (optional)
            </Label>
            <Select value={officerUserId} onValueChange={setOfficerUserId}>
              <SelectTrigger className="h-9" data-testid="select-officer-user">
                <SelectValue placeholder="No linked user" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="none">No linked user</SelectItem>
                {allUsers?.map((u) => (
                  <SelectItem key={u.id} value={String(u.id)}>
                    {u.displayName || u.username} (@{u.username})
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <Button
            disabled={
              !officerName.trim() ||
              !officerPosition.trim() ||
              addOfficer.isPending
            }
            onClick={() =>
              addOfficer.mutate({
                name: officerName,
                position: officerPosition,
                bio: officerBio || null,
                userId:
                  officerUserId && officerUserId !== "none"
                    ? Number(officerUserId)
                    : null,
              })
            }
            data-testid="button-admin-add-officer"
          >
            <Plus className="w-4 h-4 mr-1" />
            Add Officer
          </Button>
        </CardContent>
      </Card>

      {officers && officers.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Officers</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {officers.map((o, index) => (
                <div key={o.id} data-testid={`admin-officer-${o.id}`}>
                  {editingOfficer?.id === o.id ? (
                    <div className="p-3 rounded-md bg-muted/30 space-y-3">
                      <div className="grid sm:grid-cols-2 gap-3">
                        <Input
                          placeholder="Name"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          data-testid="input-edit-officer-name"
                        />
                        <Input
                          placeholder="Position"
                          value={editPosition}
                          onChange={(e) => setEditPosition(e.target.value)}
                          data-testid="input-edit-officer-position"
                        />
                      </div>
                      <Input
                        placeholder="Bio (optional)"
                        value={editBio}
                        onChange={(e) => setEditBio(e.target.value)}
                        data-testid="input-edit-officer-bio"
                      />
                      <div>
                        <Label className="text-xs text-muted-foreground mb-1 block">
                          Link to User Account
                        </Label>
                        <Select
                          value={editUserId || "none"}
                          onValueChange={(v) =>
                            setEditUserId(v === "none" ? "" : v)
                          }
                        >
                          <SelectTrigger
                            className="h-9"
                            data-testid="select-edit-officer-user"
                          >
                            <SelectValue placeholder="No linked user" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="none">No linked user</SelectItem>
                            {allUsers?.map((u) => (
                              <SelectItem key={u.id} value={String(u.id)}>
                                {u.displayName || u.username} (@{u.username})
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </div>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          disabled={
                            !editName.trim() ||
                            !editPosition.trim() ||
                            updateOfficer.isPending
                          }
                          onClick={saveEdit}
                          data-testid="button-save-officer"
                        >
                          {updateOfficer.isPending ? (
                            <Loader2 className="w-4 h-4 animate-spin mr-1" />
                          ) : (
                            <Check className="w-4 h-4 mr-1" />
                          )}
                          Save
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => setEditingOfficer(null)}
                          data-testid="button-cancel-edit-officer"
                        >
                          <X className="w-4 h-4 mr-1" />
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center justify-between gap-2 p-2 rounded-md bg-muted/30">
                      <div className="min-w-0">
                        <span className="text-sm font-medium">
                          {o.name} - {o.position}
                        </span>
                        {o.userId && (
                          <span className="text-xs text-muted-foreground ml-2">
                            <UserIcon className="w-3 h-3 inline mr-0.5" />
                            {getUserLabel(o.userId) || `User #${o.userId}`}
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-0.5 shrink-0">
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          disabled={index === 0 || reorderOfficers.isPending}
                          onClick={() => moveOfficer(index, "up")}
                          data-testid={`button-move-officer-up-${o.id}`}
                        >
                          <ArrowUp className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          disabled={
                            index === officers.length - 1 ||
                            reorderOfficers.isPending
                          }
                          onClick={() => moveOfficer(index, "down")}
                          data-testid={`button-move-officer-down-${o.id}`}
                        >
                          <ArrowDown className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => startEditing(o)}
                          data-testid={`button-edit-officer-${o.id}`}
                        >
                          <Pencil className="w-4 h-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-8 w-8"
                          onClick={() => delOfficer.mutate(o.id)}
                          data-testid={`button-delete-officer-${o.id}`}
                        >
                          <Trash2 className="w-4 h-4 text-destructive" />
                        </Button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Add Sponsor</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input
            placeholder="Sponsor Name"
            value={sponsorName}
            onChange={(e) => setSponsorName(e.target.value)}
            data-testid="input-admin-sponsor-name"
          />
          <Input
            placeholder="Website URL (optional)"
            value={sponsorUrl}
            onChange={(e) => setSponsorUrl(e.target.value)}
            data-testid="input-admin-sponsor-url"
          />
          <Input
            placeholder="Description (optional)"
            value={sponsorDesc}
            onChange={(e) => setSponsorDesc(e.target.value)}
            data-testid="input-admin-sponsor-desc"
          />
          <Button
            disabled={!sponsorName.trim() || addSponsor.isPending}
            onClick={() =>
              addSponsor.mutate({
                name: sponsorName,
                websiteUrl: sponsorUrl || null,
                description: sponsorDesc || null,
              })
            }
            data-testid="button-admin-add-sponsor"
          >
            <Plus className="w-4 h-4 mr-1" />
            Add Sponsor
          </Button>
          {sponsors && sponsors.length > 0 && (
            <div className="space-y-2 pt-2">
              {sponsors.map((s) => (
                <div
                  key={s.id}
                  className="flex items-center justify-between gap-2 p-2 rounded-md bg-muted/30"
                >
                  <span className="text-sm">{s.name}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => delSponsor.mutate(s.id)}
                  >
                    <Trash2 className="w-4 h-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

    </div>
  );
}

function HistoryAdmin() {
  const { toast } = useToast();
  const currentYear = new Date().getFullYear();
  const [year, setYear] = useState(String(currentYear));
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [imageCaption, setImageCaption] = useState("");

  const { data: events } = useQuery<HistoryEvent[]>({
    queryKey: ["/api/history", year],
  });

  const create = useMutation({
    mutationFn: async (data: any) => {
      await apiRequest("POST", "/api/admin/history", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/history", year] });
      setTitle("");
      setDescription("");
      setImageUrl("");
      setImageCaption("");
      toast({ title: "Historical event added!" });
    },
  });

  const del = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/admin/history/${id}`);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["/api/history", year] }),
  });

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Add Historical Event</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <div>
              <Label>Year</Label>
              <Input
                type="number"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                data-testid="input-admin-history-year"
              />
            </div>
            <div>
              <Label>Title</Label>
              <Input
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                data-testid="input-admin-history-title"
              />
            </div>
          </div>
          <div>
            <Label>Description</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              data-testid="input-admin-history-desc"
            />
          </div>
          <ImageUpload
            value={imageUrl || null}
            onChange={(val) => setImageUrl(val || "")}
            testId="input-admin-history-image"
          />
          {imageUrl && (
            <Input
              placeholder="Image label (optional)"
              value={imageCaption}
              onChange={(e) => setImageCaption(e.target.value)}
              data-testid="input-admin-history-caption"
            />
          )}
          <Button
            disabled={!title.trim() || !description.trim() || create.isPending}
            onClick={() =>
              create.mutate({
                year: Number(year),
                title,
                description,
                imageUrl: imageUrl || null,
                imageCaption: imageCaption || null,
              })
            }
            data-testid="button-admin-add-history"
          >
            <Plus className="w-4 h-4 mr-1" />
            Add Event
          </Button>
        </CardContent>
      </Card>

      {events && events.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">{year} Events</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {events.map((e) => (
                <div
                  key={e.id}
                  className="flex items-center justify-between gap-2 p-2 rounded-md bg-muted/30"
                >
                  <span className="text-sm">{e.title}</span>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => del.mutate(e.id)}
                  >
                    <Trash2 className="w-4 h-4 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

function UsersAdmin() {
  const { toast } = useToast();
  const { isSuperAdmin } = useAuth();
  const [usersPage, setUsersPage] = useState(0);
  const USERS_PAGE_SIZE = 10;

  const { data: users, isLoading } = useQuery<User[]>({
    queryKey: ["/api/admin/users"],
  });

  const banUser = useMutation({
    mutationFn: async ({
      userId,
      action,
      reason,
    }: {
      userId: number;
      action: string;
      reason?: string;
    }) => {
      await apiRequest("POST", `/api/admin/users/${userId}/ban`, {
        action,
        reason,
      });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
      toast({ title: "User status updated" });
    },
  });

  const changeRole = useMutation({
    mutationFn: async ({ userId, role }: { userId: number; role: string }) => {
      await apiRequest("POST", `/api/admin/users/${userId}/role`, { role });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/users"] });
      toast({ title: "Role updated" });
    },
  });

  const roleBadgeVariant = (role: string | null) => {
    switch (role) {
      case "superadmin":
        return "default" as const;
      case "admin":
        return "default" as const;
      case "moderator":
        return "outline" as const;
      case "historian":
        return "outline" as const;
      default:
        return "secondary" as const;
    }
  };

  return (
    <>
    <Card>
      <CardHeader className="pb-3">
        <CardTitle className="text-base">Manage Users</CardTitle>
      </CardHeader>
      <CardContent>
        {isLoading ? (
          <Skeleton className="h-20 w-full" />
        ) : users && users.length > 0 ? (
          (() => {
            const totalPages = Math.ceil(users.length / USERS_PAGE_SIZE);
            const pageUsers = users.slice(
              usersPage * USERS_PAGE_SIZE,
              (usersPage + 1) * USERS_PAGE_SIZE,
            );
            return (
              <div className="space-y-3">
                <div className="space-y-2">
                  {pageUsers.map((u) => {
                    return (
                      <div
                        key={u.id}
                        className="flex items-center justify-between gap-2 p-2 rounded-md bg-muted/30"
                        data-testid={`admin-user-${u.id}`}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-medium">
                            {u.username}
                          </div>
                          <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                            <Badge
                              variant={roleBadgeVariant(u.role)}
                              className="text-[10px]"
                            >
                              {u.role}
                            </Badge>
                            {u.isBanned && (
                              <Badge
                                variant="destructive"
                                className="text-[10px]"
                              >
                                Banned
                              </Badge>
                            )}
                          </div>
                        </div>
                        {isSuperAdmin && (
                        <div className="flex items-center gap-1">
                          <Select
                            value={u.role || "user"}
                            onValueChange={(role) =>
                              changeRole.mutate({ userId: u.id, role })
                            }
                          >
                            <SelectTrigger
                              className="w-32 h-8 text-xs"
                              data-testid={`select-role-${u.id}`}
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              <SelectItem value="user">User</SelectItem>
                              <SelectItem value="moderator">
                                Moderator
                              </SelectItem>
                              <SelectItem value="historian">
                                Historian
                              </SelectItem>
                              <SelectItem value="admin">Admin</SelectItem>
                              <SelectItem value="superadmin">Superadmin</SelectItem>
                            </SelectContent>
                          </Select>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() =>
                              banUser.mutate({
                                userId: u.id,
                                action: u.isBanned ? "unban" : "ban",
                                reason: "Admin action",
                              })
                            }
                            data-testid={`button-ban-${u.id}`}
                          >
                            <Ban className="w-4 h-4 mr-1" />
                            {u.isBanned ? "Unban" : "Ban"}
                          </Button>
                        </div>
                        )}
                      </div>
                    );
                  })}
                </div>
                {totalPages > 1 && (
                  <div className="flex items-center justify-between pt-1">
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setUsersPage((p) => Math.max(0, p - 1))}
                      disabled={usersPage === 0}
                      data-testid="button-users-prev"
                    >
                      Previous
                    </Button>
                    <span className="text-xs text-muted-foreground">
                      Page {usersPage + 1} of {totalPages}
                    </span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        setUsersPage((p) => Math.min(totalPages - 1, p + 1))
                      }
                      disabled={usersPage === totalPages - 1}
                      data-testid="button-users-next"
                    >
                      Next
                    </Button>
                  </div>
                )}
              </div>
            );
          })()
        ) : (
          <p className="text-sm text-muted-foreground text-center py-4">
            No users yet.
          </p>
        )}
      </CardContent>
    </Card>

    </>
  );
}

const MEMBERSHIP_SHIRT_SIZES = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL"];
const MEMBERSHIP_SHIRT_MATERIALS = ["Dryfit", "Tri-blend", "Ringspun cotton/poly"];

function MembershipAdmin() {
  const { toast } = useToast();
  const CURRENT_YEAR = new Date().getFullYear();

  const [pendingDues, setPendingDues] = useState<{ appId: number; username: string } | null>(null);
  const [shirtFile, setShirtFile] = useState<File | null>(null);
  const [invSize, setInvSize] = useState("");
  const [invMaterial, setInvMaterial] = useState("");
  const [invQty, setInvQty] = useState("1");
  const [editingInvId, setEditingInvId] = useState<number | null>(null);
  const [editingInvQty, setEditingInvQty] = useState("");

  const { data: membershipApps } = useQuery<MembershipApplication[]>({
    queryKey: ["/api/admin/membership"],
  });

  const { data: info } = useQuery<{ membershipShirtUrl?: string | null }>({
    queryKey: ["/api/club/info"],
  });

  const { data: shirtInventory = [] } = useQuery<ShirtInventoryItem[]>({
    queryKey: ["/api/admin/shirt-inventory"],
  });

  const { currentYearMemberUserIds, userIdToApp } = useMemo(() => {
    const ids = new Set<number>();
    const map = new Map<number, MembershipApplication>();
    if (membershipApps) {
      membershipApps
        .filter((app) => new Date(app.createdAt!).getFullYear() === CURRENT_YEAR)
        .forEach((app) => {
          if (app.userId != null) { ids.add(app.userId); map.set(app.userId, app); }
          (app.familyMemberIds ?? []).forEach((id) => { ids.add(id); if (!map.has(id)) map.set(id, app); });
        });
    }
    return { currentYearMemberUserIds: ids, userIdToApp: map };
  }, [membershipApps]);

  const toggleDuesPaid = useMutation({
    mutationFn: async ({ appId, duesPaid }: { appId: number; duesPaid: boolean }) => {
      await apiRequest("PATCH", `/api/admin/membership/${appId}/dues-paid`, { duesPaid });
    },
    onMutate: async ({ appId, duesPaid }) => {
      await queryClient.cancelQueries({ queryKey: ["/api/admin/membership"] });
      const previous = queryClient.getQueryData<MembershipApplication[]>(["/api/admin/membership"]);
      queryClient.setQueryData<MembershipApplication[]>(["/api/admin/membership"], (old) =>
        old ? old.map((app) => app.id === appId ? { ...app, duesPaid } : app) : old
      );
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) queryClient.setQueryData(["/api/admin/membership"], context.previous);
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["/api/admin/membership"] }),
  });

  const uploadShirt = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append("shirt", file);
      const res = await fetch("/api/admin/club/membership-shirt", { method: "POST", body: formData, credentials: "include" });
      if (!res.ok) { const err = await res.json(); throw new Error(err.message || "Upload failed"); }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/club/info"] });
      setShirtFile(null);
      toast({ title: "Membership shirt uploaded!" });
    },
    onError: (err: Error) => toast({ title: "Upload failed", description: err.message, variant: "destructive" }),
  });

  const deleteShirt = useMutation({
    mutationFn: async () => { await apiRequest("DELETE", "/api/admin/club/membership-shirt"); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/club/info"] });
      toast({ title: "Shirt image removed" });
    },
  });

  const addInventory = useMutation({
    mutationFn: async () => {
      await apiRequest("POST", "/api/admin/shirt-inventory", { size: invSize, material: invMaterial, quantity: parseInt(invQty, 10) });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/shirt-inventory"] });
      queryClient.invalidateQueries({ queryKey: ["/api/shirt-inventory/available"] });
      setInvSize(""); setInvMaterial(""); setInvQty("1");
      toast({ title: "Inventory updated" });
    },
    onError: (err: any) => toast({ title: err?.message || "Failed to add inventory", variant: "destructive" }),
  });

  const updateInventory = useMutation({
    mutationFn: async ({ id, quantity }: { id: number; quantity: number }) => {
      await apiRequest("PATCH", `/api/admin/shirt-inventory/${id}`, { quantity });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/shirt-inventory"] });
      queryClient.invalidateQueries({ queryKey: ["/api/shirt-inventory/available"] });
      setEditingInvId(null); setEditingInvQty("");
      toast({ title: "Quantity updated" });
    },
  });

  const deleteInventory = useMutation({
    mutationFn: async (id: number) => { await apiRequest("DELETE", `/api/admin/shirt-inventory/${id}`); },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/shirt-inventory"] });
      queryClient.invalidateQueries({ queryKey: ["/api/shirt-inventory/available"] });
      toast({ title: "Item removed" });
    },
  });

  const currentYearApps = (membershipApps ?? []).filter(
    (app) => new Date(app.createdAt!).getFullYear() === CURRENT_YEAR
  );

  return (
    <div className="space-y-4">
      <div className="flex justify-end">
        <Link href="/admin/enroll">
          <Button data-testid="button-enroll-member">
            <UserPlus className="w-4 h-4 mr-2" />
            Enroll a Member
          </Button>
        </Link>
      </div>
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">{CURRENT_YEAR} Applications</CardTitle>
        </CardHeader>
        <CardContent>
          {currentYearApps.length === 0 ? (
            <p className="text-sm text-muted-foreground text-center py-4">No applications yet.</p>
          ) : (
            <div className="space-y-2">
              {currentYearApps.map((app) => (
                <div
                  key={app.id}
                  className="flex items-center justify-between gap-2 p-3 rounded-md bg-muted/30 border"
                  data-testid={`membership-app-${app.id}`}
                >
                  <div className="min-w-0 flex-1 space-y-0.5">
                    <div className="text-sm font-medium">{app.fullName}</div>
                    <div className="text-xs text-muted-foreground">{app.email}</div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <Badge variant="outline" className="text-[10px]">
                        {app.membershipType === "family" ? "Family" : "Individual"}
                      </Badge>
                      {app.paymentMethod === "electronic" ? (
                        <Badge variant="outline" className="text-[10px] border-blue-400 text-blue-600 dark:text-blue-400">
                          Zeffy
                        </Badge>
                      ) : (
                        <Badge variant="outline" className="text-[10px]">
                          In Person
                        </Badge>
                      )}
                      {app.shirtSize && (
                        <span className="text-[10px] text-muted-foreground">
                          Shirt: {app.shirtSize}{app.shirtMaterial ? ` · ${app.shirtMaterial}` : ""}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <Checkbox
                      id={`dues-app-${app.id}`}
                      checked={!!app.duesPaid}
                      disabled={!!app.duesPaid}
                      onCheckedChange={() => setPendingDues({ appId: app.id, username: app.fullName })}
                      data-testid={`checkbox-dues-${app.id}`}
                    />
                    <label
                      htmlFor={`dues-app-${app.id}`}
                      className={`text-[10px] select-none ${app.duesPaid ? "text-muted-foreground" : "text-muted-foreground cursor-pointer"}`}
                    >
                      {app.duesPaid ? "Dues paid" : "Mark paid"}
                    </label>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Membership Shirt Photo</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-xs text-muted-foreground">
            Upload a photo of the {CURRENT_YEAR} membership shirt. It will appear on the membership sign-up page.
          </p>
          {info?.membershipShirtUrl ? (
            <div className="flex items-center gap-3 p-3 rounded-md bg-muted/30">
              <img
                src={info.membershipShirtUrl}
                alt="Membership shirt"
                className="w-16 h-16 object-contain rounded"
                data-testid="img-admin-shirt-preview"
              />
              <div className="flex-1">
                <p className="text-sm font-medium">Current shirt photo</p>
              </div>
              <Button variant="ghost" size="icon" onClick={() => deleteShirt.mutate()} disabled={deleteShirt.isPending} data-testid="button-admin-delete-shirt">
                {deleteShirt.isPending ? <Loader2 className="w-4 h-4 animate-spin" /> : <Trash2 className="w-4 h-4 text-destructive" />}
              </Button>
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">No shirt photo uploaded yet.</p>
          )}
          <div className="space-y-2">
            <Input type="file" accept="image/jpeg,image/png,image/gif,image/webp" onChange={(e) => setShirtFile(e.target.files?.[0] || null)} className="cursor-pointer" data-testid="input-admin-shirt-file" />
            <Button disabled={!shirtFile || uploadShirt.isPending} onClick={() => shirtFile && uploadShirt.mutate(shirtFile)} data-testid="button-admin-upload-shirt">
              {uploadShirt.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : <Upload className="w-4 h-4 mr-1" />}
              {info?.membershipShirtUrl ? "Replace Shirt Photo" : "Upload Shirt Photo"}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Shirt Inventory</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-xs text-muted-foreground">
            Track available shirt sizes and materials. Only combinations with quantity &gt; 0 will appear as options on the sign-up form.
          </p>
          {shirtInventory.length > 0 ? (
            <div className="space-y-2" data-testid="list-shirt-inventory">
              {shirtInventory.map((item) => (
                <div key={item.id} className="flex items-center gap-2 p-2 rounded-md border bg-muted/30" data-testid={`row-inventory-${item.id}`}>
                  <div className="flex-1 text-sm">
                    <span className="font-medium">{item.size}</span>
                    <span className="text-muted-foreground mx-1">·</span>
                    <span>{item.material}</span>
                  </div>
                  {editingInvId === item.id ? (
                    <div className="flex items-center gap-1">
                      <Input type="number" min="0" value={editingInvQty} onChange={(e) => setEditingInvQty(e.target.value)} className="w-20 h-7 text-xs" data-testid={`input-inv-qty-${item.id}`} />
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => updateInventory.mutate({ id: item.id, quantity: parseInt(editingInvQty, 10) })} disabled={updateInventory.isPending} data-testid={`button-inv-save-${item.id}`}>
                        <Check className="w-3 h-3 text-green-600" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => { setEditingInvId(null); setEditingInvQty(""); }} data-testid={`button-inv-cancel-${item.id}`}>
                        <X className="w-3 h-3" />
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <span className={`text-sm font-medium ${item.quantity === 0 ? "text-destructive" : "text-green-600"}`}>{item.quantity} in stock</span>
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => { setEditingInvId(item.id); setEditingInvQty(String(item.quantity)); }} data-testid={`button-inv-edit-${item.id}`}>
                        <Pencil className="w-3 h-3" />
                      </Button>
                      <Button size="icon" variant="ghost" className="h-7 w-7" onClick={() => deleteInventory.mutate(item.id)} disabled={deleteInventory.isPending} data-testid={`button-inv-delete-${item.id}`}>
                        <Trash2 className="w-3 h-3 text-destructive" />
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-muted-foreground">No inventory added yet.</p>
          )}
          <div className="border-t pt-3 space-y-2">
            <p className="text-xs font-medium">Add Inventory</p>
            <div className="grid sm:grid-cols-3 gap-2">
              <Select value={invSize} onValueChange={setInvSize}>
                <SelectTrigger className="h-8 text-xs" data-testid="select-inv-size"><SelectValue placeholder="Size..." /></SelectTrigger>
                <SelectContent>
                  {MEMBERSHIP_SHIRT_SIZES.map((s) => <SelectItem key={s} value={s} className="text-xs">{s}</SelectItem>)}
                </SelectContent>
              </Select>
              <Select value={invMaterial} onValueChange={setInvMaterial}>
                <SelectTrigger className="h-8 text-xs" data-testid="select-inv-material"><SelectValue placeholder="Material..." /></SelectTrigger>
                <SelectContent>
                  {MEMBERSHIP_SHIRT_MATERIALS.map((m) => <SelectItem key={m} value={m} className="text-xs">{m}</SelectItem>)}
                </SelectContent>
              </Select>
              <Input type="number" min="1" placeholder="Qty" value={invQty} onChange={(e) => setInvQty(e.target.value)} className="h-8 text-xs" data-testid="input-inv-add-qty" />
            </div>
            <Button size="sm" onClick={() => addInventory.mutate()} disabled={!invSize || !invMaterial || !invQty || addInventory.isPending} data-testid="button-inv-add">
              {addInventory.isPending ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <Plus className="w-3 h-3 mr-1" />}
              Add to Inventory
            </Button>
          </div>
        </CardContent>
      </Card>

      <Dialog open={!!pendingDues} onOpenChange={(open) => { if (!open) setPendingDues(null); }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Confirm Dues Payment</DialogTitle>
            <DialogDescription>
              Mark <strong>{pendingDues?.username}</strong> as having paid their {CURRENT_YEAR} dues? This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="outline" onClick={() => setPendingDues(null)} data-testid="button-cancel-dues">Cancel</Button>
            <Button onClick={() => { if (pendingDues) { toggleDuesPaid.mutate({ appId: pendingDues.appId, duesPaid: true }); setPendingDues(null); } }} data-testid="button-confirm-dues">Confirm</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function LeaguesAdmin() {
  const { toast } = useToast();
  const { isSuperAdmin } = useAuth();
  const [name, setName] = useState("");
  const [udiscUrl, setUdiscUrl] = useState("");

  const [scrapePage, setScrapePage] = useState(0);
  const SCRAPE_PAGE_SIZE = 10;

  const { data: leagues } = useQuery<any[]>({ queryKey: ["/api/leagues"] });
  const { data: logs, isLoading: logsLoading } = useQuery<ScrapeLogEntry[]>({
    queryKey: ["/api/admin/scrape-health"],
  });

  const create = useMutation({
    mutationFn: async (data: any) => {
      await apiRequest("POST", "/api/admin/leagues", data);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leagues"] });
      setName("");
      setUdiscUrl("");
      toast({ title: "League added!" });
    },
  });

  const del = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/admin/leagues/${id}`);
    },
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: ["/api/leagues"] }),
  });

  const clearData = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("POST", `/api/admin/leagues/${id}/clear`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/leagues"] });
      toast({ title: "League data cleared" });
    },
    onError: () =>
      toast({ title: "Failed to clear data", variant: "destructive" }),
  });

  const scrapeNow = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/admin/scrape-now");
      return res.json();
    },
    onSuccess: (data: any) => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/scrape-health"] });
      queryClient.invalidateQueries({ queryKey: ["/api/leagues"] });
      toast({ title: data?.message || "Scrape completed" });
    },
    onError: () => {
      toast({ title: "Scrape failed", variant: "destructive" });
    },
  });

  const refreshAllPdga = useMutation({
    mutationFn: async () => {
      const res = await apiRequest("POST", "/api/admin/pdga/refresh-all");
      return res.json();
    },
    onSuccess: (data: any) => {
      toast({ title: data?.message || "PDGA refresh started" });
    },
    onError: () => {
      toast({ title: "PDGA refresh failed", variant: "destructive" });
    },
  });

  return (
    <div className="space-y-4">
      {isSuperAdmin && (
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-base">Add League</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <Input
            placeholder="League name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            data-testid="input-admin-league-name"
          />
          <Input
            placeholder="UDisc URL (optional)"
            value={udiscUrl}
            onChange={(e) => setUdiscUrl(e.target.value)}
            data-testid="input-admin-league-url"
          />
          <Button
            disabled={!name.trim() || create.isPending}
            onClick={() => create.mutate({ name, udiscUrl: udiscUrl || null })}
            data-testid="button-admin-add-league"
          >
            <Plus className="w-4 h-4 mr-1" />
            Add League
          </Button>
        </CardContent>
      </Card>
      )}
      {leagues && leagues.length > 0 && (
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="text-base">Existing Leagues</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {leagues.map((l: any) => (
                <div
                  key={l.id}
                  className="flex items-center justify-between gap-2 p-3 rounded-md bg-muted/30"
                >
                  <div>
                    <span className="text-sm font-medium">{l.name}</span>
                    {l.udiscUrl && (
                      <p className="text-xs text-muted-foreground truncate max-w-48">
                        {l.udiscUrl}
                      </p>
                    )}
                  </div>
                  {isSuperAdmin && (
                  <div className="flex gap-1.5">
                    <Button
                      variant="ghost"
                      size="icon"
                      disabled={clearData.isPending}
                      onClick={() => {
                        if (
                          confirm(
                            `Clear all scraped data for "${l.name}"? This cannot be undone.`,
                          )
                        )
                          clearData.mutate(l.id);
                      }}
                      title="Clear league data"
                      data-testid={`button-clear-league-${l.id}`}
                    >
                      {clearData.isPending ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Eraser className="w-4 h-4 text-amber-500" />
                      )}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => del.mutate(l.id)}
                      data-testid={`button-delete-league-${l.id}`}
                    >
                      <Trash2 className="w-4 h-4 text-destructive" />
                    </Button>
                  </div>
                  )}
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <CardTitle className="text-base">Scrape Data</CardTitle>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="outline"
                onClick={() => refreshAllPdga.mutate()}
                disabled={refreshAllPdga.isPending}
                data-testid="button-refresh-pdga-all"
              >
                {refreshAllPdga.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-1" />
                ) : (
                  <RefreshCw className="w-4 h-4 mr-1" />
                )}
                Scrape PDGA
              </Button>
              <Button
                size="sm"
                onClick={() => scrapeNow.mutate()}
                disabled={scrapeNow.isPending}
                data-testid="button-scrape-now"
              >
                {scrapeNow.isPending ? (
                  <Loader2 className="w-4 h-4 animate-spin mr-1" />
                ) : (
                  <Activity className="w-4 h-4 mr-1" />
                )}
                Scrape UDisc
              </Button>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {logsLoading ? (
            <Skeleton className="h-20 w-full" />
          ) : logs && logs.length > 0 ? (
            (() => {
              const totalPages = Math.ceil(logs.length / SCRAPE_PAGE_SIZE);
              const pageLogs = logs.slice(
                scrapePage * SCRAPE_PAGE_SIZE,
                (scrapePage + 1) * SCRAPE_PAGE_SIZE,
              );
              return (
                <div className="space-y-3">
                  <div className="space-y-2">
                    {pageLogs.map((l) => (
                      <div
                        key={l.id}
                        className="p-3 rounded-md bg-muted/30 text-sm"
                        data-testid={`scrape-log-${l.id}`}
                      >
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <Badge
                            variant={
                              l.status === "completed"
                                ? "default"
                                : l.status === "error"
                                  ? "destructive"
                                  : "secondary"
                            }
                            className="text-[10px]"
                          >
                            {l.status}
                          </Badge>
                          <span className="text-xs text-muted-foreground">
                            {l.startedAt &&
                              new Date(l.startedAt).toLocaleString()}
                          </span>
                        </div>
                        <div className="grid grid-cols-3 gap-2 mt-2 text-xs">
                          <div>
                            <span className="text-muted-foreground">
                              Duration:
                            </span>{" "}
                            {l.duration ? `${l.duration}ms` : "-"}
                          </div>
                          <div>
                            <span className="text-muted-foreground">
                              Events:
                            </span>{" "}
                            {l.eventsScraped ?? 0}
                          </div>
                          <div>
                            <span className="text-muted-foreground">
                              Players:
                            </span>{" "}
                            {l.playersScraped ?? 0}
                          </div>
                        </div>
                        {l.errorMessage && (
                          <p className="text-xs text-destructive mt-1">
                            {l.errorMessage}
                          </p>
                        )}
                      </div>
                    ))}
                  </div>
                  {totalPages > 1 && (
                    <div className="flex items-center justify-between pt-1">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setScrapePage((p) => Math.max(0, p - 1))}
                        disabled={scrapePage === 0}
                        data-testid="button-scrape-prev"
                      >
                        Previous
                      </Button>
                      <span className="text-xs text-muted-foreground">
                        Page {scrapePage + 1} of {totalPages}
                      </span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setScrapePage((p) => Math.min(totalPages - 1, p + 1))
                        }
                        disabled={scrapePage === totalPages - 1}
                        data-testid="button-scrape-next"
                      >
                        Next
                      </Button>
                    </div>
                  )}
                </div>
              );
            })()
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">
              No scrape history yet.
            </p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

function TransactionCategoriesAdmin() {
  const { toast } = useToast();
  const [newName, setNewName] = useState("");
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editingName, setEditingName] = useState("");
  const [deleteTarget, setDeleteTarget] = useState<TransactionCategory | null>(
    null,
  );
  const [transferToName, setTransferToName] = useState("");
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deleteCount, setDeleteCount] = useState(0);

  const { data: categories, isLoading } = useQuery<TransactionCategory[]>({
    queryKey: ["/api/admin/transaction-categories"],
  });

  const createMutation = useMutation({
    mutationFn: async (name: string) => {
      const res = await apiRequest(
        "POST",
        "/api/admin/transaction-categories",
        { name },
      );
      if (!res.ok) {
        const body = await res.json();
        throw new Error(body.message || "Failed to create category");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["/api/admin/transaction-categories"],
      });
      setNewName("");
      toast({ title: "Category created" });
    },
    onError: (err: Error) =>
      toast({ title: err.message, variant: "destructive" }),
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, name }: { id: number; name: string }) => {
      const res = await apiRequest(
        "PATCH",
        `/api/admin/transaction-categories/${id}`,
        { name },
      );
      if (!res.ok) {
        const body = await res.json();
        throw new Error(body.message || "Failed to update category");
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({
        queryKey: ["/api/admin/transaction-categories"],
      });
      queryClient.invalidateQueries({ queryKey: ["/api/admin/transactions"] });
      setEditingId(null);
      setEditingName("");
      toast({ title: "Category updated" });
    },
    onError: (err: Error) =>
      toast({ title: err.message, variant: "destructive" }),
  });

  const deleteMutation = useMutation({
    mutationFn: async ({
      id,
      transferTo,
    }: {
      id: number;
      transferTo?: string;
    }) => {
      const res = await apiRequest(
        "DELETE",
        `/api/admin/transaction-categories/${id}`,
        transferTo ? { transferToName: transferTo } : {},
      );
      if (res.status === 409) {
        const body = await res.json();
        return { conflict: true, count: body.count as number };
      }
      if (!res.ok) {
        const body = await res.json();
        throw new Error(body.message || "Failed to delete category");
      }
      return { conflict: false };
    },
    onSuccess: (data, variables) => {
      if (data.conflict) {
        setDeleteCount(data.count ?? 0);
        setDeleteDialogOpen(true);
        setTransferToName("");
      } else {
        queryClient.invalidateQueries({
          queryKey: ["/api/admin/transaction-categories"],
        });
        queryClient.invalidateQueries({
          queryKey: ["/api/admin/transactions"],
        });
        setDeleteTarget(null);
        setDeleteDialogOpen(false);
        toast({ title: "Category deleted" });
      }
    },
    onError: (err: Error) =>
      toast({ title: err.message, variant: "destructive" }),
  });

  const handleDeleteClick = (cat: TransactionCategory) => {
    setDeleteTarget(cat);
    deleteMutation.mutate({ id: cat.id });
  };

  const handleTransferAndDelete = () => {
    if (!deleteTarget || !transferToName) return;
    deleteMutation.mutate({ id: deleteTarget.id, transferTo: transferToName });
  };

  const otherCategories =
    categories?.filter((c) => c.id !== deleteTarget?.id) ?? [];

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Tag className="w-5 h-5" />
          Transaction Categories
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {isLoading ? (
          <div className="space-y-2">
            {[1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-9 w-full" />
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {categories?.map((cat) => (
              <div
                key={cat.id}
                data-testid={`category-row-${cat.id}`}
                className="flex items-center gap-2 border rounded-md px-3 py-2"
              >
                {editingId === cat.id ? (
                  <>
                    <Input
                      data-testid={`input-edit-category-${cat.id}`}
                      className="h-7 text-sm flex-1"
                      value={editingName}
                      onChange={(e) => setEditingName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter")
                          updateMutation.mutate({
                            id: cat.id,
                            name: editingName,
                          });
                        if (e.key === "Escape") {
                          setEditingId(null);
                          setEditingName("");
                        }
                      }}
                      autoFocus
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      data-testid={`button-save-category-${cat.id}`}
                      disabled={updateMutation.isPending || !editingName.trim()}
                      onClick={() =>
                        updateMutation.mutate({ id: cat.id, name: editingName })
                      }
                    >
                      <Check className="w-3.5 h-3.5 text-green-600" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      data-testid={`button-cancel-edit-category-${cat.id}`}
                      onClick={() => {
                        setEditingId(null);
                        setEditingName("");
                      }}
                    >
                      <X className="w-3.5 h-3.5" />
                    </Button>
                  </>
                ) : (
                  <>
                    <span className="flex-1 text-sm">{cat.name}</span>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      data-testid={`button-edit-category-${cat.id}`}
                      onClick={() => {
                        setEditingId(cat.id);
                        setEditingName(cat.name);
                      }}
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      className="h-7 w-7"
                      data-testid={`button-delete-category-${cat.id}`}
                      disabled={deleteMutation.isPending}
                      onClick={() => handleDeleteClick(cat)}
                    >
                      <Trash2 className="w-3.5 h-3.5 text-destructive" />
                    </Button>
                  </>
                )}
              </div>
            ))}
            {categories?.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-2">
                No categories yet. Add one below.
              </p>
            )}
          </div>
        )}

        <div className="flex gap-2">
          <Input
            data-testid="input-new-category"
            placeholder="New category name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && newName.trim())
                createMutation.mutate(newName.trim());
            }}
            className="flex-1"
          />
          <Button
            data-testid="button-add-category"
            onClick={() => {
              if (newName.trim()) createMutation.mutate(newName.trim());
            }}
            disabled={createMutation.isPending || !newName.trim()}
          >
            {createMutation.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <Plus className="w-4 h-4" />
            )}
            Add
          </Button>
        </div>
      </CardContent>

      <Dialog
        open={deleteDialogOpen}
        onOpenChange={(open) => {
          if (!open) {
            setDeleteDialogOpen(false);
            setDeleteTarget(null);
            setTransferToName("");
          }
        }}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Transfer Transactions Before Deleting</DialogTitle>
            <DialogDescription>
              The category <strong>&quot;{deleteTarget?.name}&quot;</strong> is
              assigned to {deleteCount} transaction
              {deleteCount !== 1 ? "s" : ""}. To delete this category, you must
              transfer all those transactions to a different category first.
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2 py-2">
            <Label>Transfer transactions to</Label>
            <Select value={transferToName} onValueChange={setTransferToName}>
              <SelectTrigger data-testid="select-transfer-category">
                <SelectValue placeholder="Select a category" />
              </SelectTrigger>
              <SelectContent>
                {otherCategories.map((c) => (
                  <SelectItem key={c.id} value={c.name}>
                    {c.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => {
                setDeleteDialogOpen(false);
                setDeleteTarget(null);
                setTransferToName("");
              }}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              data-testid="button-confirm-transfer-delete"
              disabled={!transferToName || deleteMutation.isPending}
              onClick={handleTransferAndDelete}
            >
              {deleteMutation.isPending ? (
                <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              ) : null}
              Transfer &amp; Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Card>
  );
}

function TransactionsAdmin() {
  const { toast } = useToast();
  const { user, isSuperAdmin } = useAuth();
  const [type, setType] = useState("");
  const [category, setCategory] = useState("");
  const [description, setDescription] = useState("");
  const [amount, setAmount] = useState("");
  const [leagueEventId, setLeagueEventId] = useState("");

  const [filterDateFrom, setFilterDateFrom] = useState("");
  const [filterDateTo, setFilterDateTo] = useState("");
  const [filterType, setFilterType] = useState("all");
  const [filterCategory, setFilterCategory] = useState("all");
  const [filterEventId, setFilterEventId] = useState("all");

  const { data: transactions, isLoading } = useQuery<Transaction[]>({
    queryKey: ["/api/admin/transactions"],
  });

  const { data: leagueEvents } = useQuery<LeagueEvent[]>({
    queryKey: ["/api/admin/league-events"],
  });

  const { data: categories } = useQuery<TransactionCategory[]>({
    queryKey: ["/api/admin/transaction-categories"],
  });

  const create = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("POST", "/api/admin/transactions", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/transactions"] });
      setType("");
      setCategory("");
      setDescription("");
      setAmount("");
      setLeagueEventId("");
      toast({ title: "Transaction recorded" });
    },
    onError: () =>
      toast({ title: "Failed to record transaction", variant: "destructive" }),
  });

  const remove = useMutation({
    mutationFn: async (id: number) => {
      const res = await apiRequest("DELETE", `/api/admin/transactions/${id}`);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/transactions"] });
      toast({ title: "Transaction deleted" });
    },
    onError: () =>
      toast({ title: "Failed to delete transaction", variant: "destructive" }),
  });

  const handleSubmit = () => {
    if (!type || !category || !description || !amount) {
      toast({
        title: "Please fill in all required fields",
        variant: "destructive",
      });
      return;
    }
    const amountCents = Math.round(parseFloat(amount) * 100);
    if (isNaN(amountCents) || amountCents <= 0) {
      toast({ title: "Please enter a valid amount", variant: "destructive" });
      return;
    }
    create.mutate({
      type,
      category,
      description,
      amount: amountCents,
      leagueEventId:
        leagueEventId && leagueEventId !== "none"
          ? Number(leagueEventId)
          : null,
    });
  };

  const formatAmount = (cents: number) => `$${(cents / 100).toFixed(2)}`;
  const getCategoryLabel = (val: string) =>
    categories?.find((c) => c.name === val)?.name ?? val;
  const getEventName = (id: number | null) => {
    if (!id || !leagueEvents) return null;
    return leagueEvents.find((e) => e.id === id)?.name ?? null;
  };

  const filtered = useMemo(() => {
    if (!transactions) return [];
    return transactions.filter((t) => {
      if (filterType !== "all" && t.type !== filterType) return false;
      if (filterCategory !== "all" && t.category !== filterCategory)
        return false;
      if (filterEventId !== "all") {
        if (filterEventId === "none") {
          if (t.leagueEventId != null) return false;
        } else {
          if (String(t.leagueEventId) !== filterEventId) return false;
        }
      }
      if (filterDateFrom) {
        const from = new Date(filterDateFrom);
        if (t.createdAt && new Date(t.createdAt) < from) return false;
      }
      if (filterDateTo) {
        const to = new Date(filterDateTo);
        to.setHours(23, 59, 59, 999);
        if (t.createdAt && new Date(t.createdAt) > to) return false;
      }
      return true;
    });
  }, [
    transactions,
    filterType,
    filterCategory,
    filterEventId,
    filterDateFrom,
    filterDateTo,
  ]);

  const totalDeposits = useMemo(
    () =>
      filtered
        .filter((t) => t.type === "deposit")
        .reduce((s, t) => s + t.amount, 0),
    [filtered],
  );
  const totalWithdrawals = useMemo(
    () =>
      filtered
        .filter((t) => t.type === "withdrawal")
        .reduce((s, t) => s + t.amount, 0),
    [filtered],
  );
  const balance = totalDeposits - totalWithdrawals;

  const chartData = useMemo(() => {
    const byDay: Record<string, { deposit: number; withdrawal: number }> = {};
    const sorted = [...filtered].sort(
      (a, b) =>
        new Date(a.createdAt!).getTime() - new Date(b.createdAt!).getTime(),
    );
    for (const t of sorted) {
      const day = new Date(t.createdAt!).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
      });
      if (!byDay[day]) byDay[day] = { deposit: 0, withdrawal: 0 };
      if (t.type === "deposit") byDay[day].deposit += t.amount / 100;
      else byDay[day].withdrawal += t.amount / 100;
    }
    let running = 0;
    return Object.entries(byDay).map(([date, vals]) => {
      running += vals.deposit - vals.withdrawal;
      return {
        date,
        deposit: vals.deposit,
        withdrawal: vals.withdrawal,
        balance: parseFloat(running.toFixed(2)),
      };
    });
  }, [filtered]);

  const hasFilters =
    filterType !== "all" ||
    filterCategory !== "all" ||
    filterEventId !== "all" ||
    filterDateFrom ||
    filterDateTo;

  return (
    <div className="space-y-6">
      <TransactionCategoriesAdmin />
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <DollarSign className="w-5 h-5" />
            Record Transaction
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>
                Type <span className="text-destructive">*</span>
              </Label>
              <Select value={type} onValueChange={setType}>
                <SelectTrigger data-testid="select-transaction-type">
                  <SelectValue placeholder="Deposit or Withdrawal" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="deposit">Deposit</SelectItem>
                  <SelectItem value="withdrawal">Withdrawal</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label>
                Category <span className="text-destructive">*</span>
              </Label>
              <Select value={category} onValueChange={setCategory}>
                <SelectTrigger data-testid="select-transaction-category">
                  <SelectValue placeholder="Select category" />
                </SelectTrigger>
                <SelectContent>
                  {categories?.map((c) => (
                    <SelectItem key={c.id} value={c.name}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <div className="space-y-2">
            <Label>
              Description <span className="text-destructive">*</span>
            </Label>
            <Input
              data-testid="input-transaction-description"
              placeholder="Enter description"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label>
                Amount ($) <span className="text-destructive">*</span>
              </Label>
              <Input
                data-testid="input-transaction-amount"
                type="number"
                min="0"
                step="0.01"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div className="space-y-2">
              <Label>League Event (optional)</Label>
              <Select value={leagueEventId} onValueChange={setLeagueEventId}>
                <SelectTrigger data-testid="select-transaction-event">
                  <SelectValue placeholder="No event" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">No event</SelectItem>
                  {leagueEvents?.map((e) => (
                    <SelectItem key={e.id} value={String(e.id)}>
                      {e.name}
                      {e.date
                        ? ` (${new Date(e.date).toLocaleDateString()})`
                        : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
          <Button
            data-testid="button-add-transaction"
            onClick={handleSubmit}
            disabled={create.isPending}
          >
            {create.isPending ? (
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            ) : (
              <Plus className="w-4 h-4 mr-2" />
            )}
            Record Transaction
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Transaction History</CardTitle>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="space-y-2">
              {[1, 2, 3].map((i) => (
                <Skeleton key={i} className="h-12 w-full" />
              ))}
            </div>
          ) : transactions && transactions.length > 0 ? (
            <div className="space-y-2">
              {filtered.map((t) => (
                <div
                  key={t.id}
                  data-testid={`transaction-row-${t.id}`}
                  className="flex items-center justify-between p-3 border rounded-md gap-3"
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <Badge
                      variant={t.type === "deposit" ? "default" : "destructive"}
                      className="shrink-0"
                    >
                      {t.type === "deposit" ? "+" : "-"}
                      {formatAmount(t.amount)}
                    </Badge>
                    <div className="min-w-0">
                      <p className="text-sm font-medium truncate">
                        {t.description}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {getCategoryLabel(t.category)}
                        {getEventName(t.leagueEventId) &&
                          ` · ${getEventName(t.leagueEventId)}`}
                        {t.createdAt &&
                          ` · ${new Date(t.createdAt).toLocaleDateString()}`}
                      </p>
                    </div>
                  </div>
                  {(isSuperAdmin || t.createdBy === user?.id) && (
                  <Button
                    variant="ghost"
                    size="icon"
                    data-testid={`button-delete-transaction-${t.id}`}
                    onClick={() => remove.mutate(t.id)}
                    disabled={remove.isPending}
                  >
                    <Trash2 className="w-4 h-4 text-destructive" />
                  </Button>
                  )}
                </div>
              ))}
              {filtered.length === 0 && (
                <p className="text-sm text-muted-foreground text-center py-4">
                  No transactions match the current filters.
                </p>
              )}
            </div>
          ) : (
            <p className="text-sm text-muted-foreground text-center py-4">
              No transactions recorded yet.
            </p>
          )}
        </CardContent>
      </Card>

      <Card data-testid="card-balance-analytics">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <DollarSign className="w-5 h-5" />
            Balance &amp; Analytics
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground uppercase tracking-wide">
                Date From
              </Label>
              <Input
                data-testid="filter-date-from"
                type="date"
                value={filterDateFrom}
                onChange={(e) => setFilterDateFrom(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground uppercase tracking-wide">
                Date To
              </Label>
              <Input
                data-testid="filter-date-to"
                type="date"
                value={filterDateTo}
                onChange={(e) => setFilterDateTo(e.target.value)}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground uppercase tracking-wide">
                Type
              </Label>
              <Select value={filterType} onValueChange={setFilterType}>
                <SelectTrigger data-testid="filter-type">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Types</SelectItem>
                  <SelectItem value="deposit">Deposits</SelectItem>
                  <SelectItem value="withdrawal">Withdrawals</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground uppercase tracking-wide">
                Category
              </Label>
              <Select value={filterCategory} onValueChange={setFilterCategory}>
                <SelectTrigger data-testid="filter-category">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Categories</SelectItem>
                  {categories?.map((c) => (
                    <SelectItem key={c.id} value={c.name}>
                      {c.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground uppercase tracking-wide">
                League Event
              </Label>
              <Select value={filterEventId} onValueChange={setFilterEventId}>
                <SelectTrigger data-testid="filter-event">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All Events</SelectItem>
                  <SelectItem value="none">No Event</SelectItem>
                  {leagueEvents?.map((e) => (
                    <SelectItem key={e.id} value={String(e.id)}>
                      {e.name}
                      {e.date
                        ? ` (${new Date(e.date).toLocaleDateString()})`
                        : ""}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {hasFilters && (
              <div className="flex items-end">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => {
                    setFilterType("all");
                    setFilterCategory("all");
                    setFilterEventId("all");
                    setFilterDateFrom("");
                    setFilterDateTo("");
                  }}
                >
                  <X className="w-3 h-3 mr-1" /> Clear Filters
                </Button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div className="rounded-lg border p-4 text-center">
              <p className="text-xs text-muted-foreground mb-1">
                Account Balance
              </p>
              <p
                data-testid="text-balance"
                className={`text-2xl font-bold ${balance >= 0 ? "text-green-600 dark:text-green-400" : "text-destructive"}`}
              >
                {balance >= 0 ? "+" : ""}
                {formatAmount(Math.abs(balance))}
              </p>
            </div>
            <div className="rounded-lg border p-4 text-center">
              <p className="text-xs text-muted-foreground mb-1">
                Total Deposits
              </p>
              <p
                data-testid="text-total-deposits"
                className="text-2xl font-bold text-green-600 dark:text-green-400"
              >
                +{formatAmount(totalDeposits)}
              </p>
            </div>
            <div className="rounded-lg border p-4 text-center">
              <p className="text-xs text-muted-foreground mb-1">
                Total Withdrawals
              </p>
              <p
                data-testid="text-total-withdrawals"
                className="text-2xl font-bold text-destructive"
              >
                -{formatAmount(totalWithdrawals)}
              </p>
            </div>
          </div>

          {chartData.length > 0 ? (
            <div>
              <p className="text-sm font-medium mb-3">Transactions Over Time</p>
              <ResponsiveContainer width="100%" height={280}>
                <ComposedChart
                  data={chartData}
                  margin={{ top: 4, right: 8, left: 0, bottom: 0 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    className="stroke-muted"
                  />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis
                    tickFormatter={(v) => `$${v}`}
                    tick={{ fontSize: 11 }}
                    width={60}
                  />
                  <Tooltip
                    formatter={(value: number, name: string) => [
                      `$${value.toFixed(2)}`,
                      name.charAt(0).toUpperCase() + name.slice(1),
                    ]}
                  />
                  <Legend />
                  <Bar
                    dataKey="deposit"
                    name="Deposits"
                    fill="#22c55e"
                    radius={[3, 3, 0, 0]}
                  />
                  <Bar
                    dataKey="withdrawal"
                    name="Withdrawals"
                    fill="#ef4444"
                    radius={[3, 3, 0, 0]}
                  />
                  <Line
                    type="monotone"
                    dataKey="balance"
                    name="Balance"
                    stroke="#3b82f6"
                    strokeWidth={2}
                    dot={{ r: 3 }}
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="flex items-center justify-center h-32 border rounded-lg">
              <p className="text-sm text-muted-foreground">
                No data to display{hasFilters ? " for the current filters" : ""}
                .
              </p>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}

// ─── Kanban ──────────────────────────────────────────────────────────────────

const BUCKET_COLORS = [
  "#6366f1",
  "#8b5cf6",
  "#ec4899",
  "#ef4444",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#14b8a6",
  "#06b6d4",
  "#3b82f6",
];

const LABEL_COLORS = [
  "#6366f1",
  "#8b5cf6",
  "#ec4899",
  "#ef4444",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#14b8a6",
  "#06b6d4",
  "#3b82f6",
  "#64748b",
  "#78716c",
];

function KanbanAdmin() {
  const { toast } = useToast();
  const [bucketDialogOpen, setBucketDialogOpen] = useState(false);
  const [editingBucket, setEditingBucket] =
    useState<KanbanBucketWithItems | null>(null);
  const [bucketName, setBucketName] = useState("");
  const [bucketColor, setBucketColor] = useState(BUCKET_COLORS[0]);
  const [newBucketName, setNewBucketName] = useState("");
  const [newBucketColor, setNewBucketColor] = useState(BUCKET_COLORS[0]);

  const [selectedItemId, setSelectedItemId] = useState<number | null>(null);
  const [itemDialogOpen, setItemDialogOpen] = useState(false);

  const [newItemTitle, setNewItemTitle] = useState("");
  const [addingToBucket, setAddingToBucket] = useState<number | null>(null);

  const [labelDialogOpen, setLabelDialogOpen] = useState(false);
  const [newLabelName, setNewLabelName] = useState("");
  const [newLabelColor, setNewLabelColor] = useState(LABEL_COLORS[0]);

  const [activeCardId, setActiveCardId] = useState<number | null>(null);
  const [confirmDeleteBucketId, setConfirmDeleteBucketId] = useState<
    number | null
  >(null);
  const [confirmDeleteLabelId, setConfirmDeleteLabelId] = useState<
    number | null
  >(null);

  const { data: board, isLoading } = useQuery<KanbanBucketWithItems[]>({
    queryKey: ["/api/admin/kanban/board"],
  });

  const { data: allUsers } = useQuery<User[]>({
    queryKey: ["/api/admin/users"],
  });
  const adminUsers =
    allUsers?.filter((u) => u.role === "admin" || u.role === "moderator") ?? [];

  const { data: allLabels = [] } = useQuery<KanbanLabel[]>({
    queryKey: ["/api/admin/kanban/labels"],
  });

  const invalidateBoard = () =>
    queryClient.invalidateQueries({ queryKey: ["/api/admin/kanban/board"] });

  const selectedItem = useMemo(() => {
    if (!selectedItemId || !board) return null;
    for (const bucket of board) {
      const found = bucket.items.find((i) => i.id === selectedItemId);
      if (found) return found;
    }
    return null;
  }, [selectedItemId, board]);

  const activeCard = useMemo(() => {
    if (!activeCardId || !board) return null;
    for (const bucket of board) {
      const found = bucket.items.find((i) => i.id === activeCardId);
      if (found) return found;
    }
    return null;
  }, [activeCardId, board]);

  const createBucket = useMutation({
    mutationFn: async (data: {
      name: string;
      color: string;
      sortOrder: number;
    }) => {
      const res = await apiRequest("POST", "/api/admin/kanban/buckets", data);
      return res.json();
    },
    onSuccess: () => {
      invalidateBoard();
      setBucketDialogOpen(false);
      toast({ title: "Bucket created!" });
    },
    onError: (e: Error) =>
      toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const updateBucket = useMutation({
    mutationFn: async ({
      id,
      ...data
    }: {
      id: number;
      name: string;
      color: string;
    }) => {
      const res = await apiRequest(
        "PATCH",
        `/api/admin/kanban/buckets/${id}`,
        data,
      );
      return res.json();
    },
    onSuccess: () => {
      invalidateBoard();
      setBucketDialogOpen(false);
      setEditingBucket(null);
      toast({ title: "Bucket updated!" });
    },
    onError: (e: Error) =>
      toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const deleteBucket = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/admin/kanban/buckets/${id}`);
    },
    onSuccess: () => {
      invalidateBoard();
      toast({ title: "Bucket deleted" });
    },
    onError: (e: Error) =>
      toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const BOARD_KEY = ["/api/admin/kanban/board"] as const;

  const createItem = useMutation({
    mutationFn: async (data: { bucketId: number; title: string }) => {
      const res = await apiRequest("POST", "/api/admin/kanban/items", data);
      return res.json();
    },
    onMutate: async ({ bucketId, title }) => {
      await queryClient.cancelQueries({ queryKey: BOARD_KEY });
      const previous =
        queryClient.getQueryData<KanbanBucketWithItems[]>(BOARD_KEY);
      const tempItem: KanbanItemWithDetails = {
        id: -Date.now(),
        bucketId,
        title,
        description: null,
        dueDate: null,
        sortOrder: 0,
        createdAt: null,
        assignees: [],
        subtasks: [],
        labels: [],
        attachments: [],
      };
      queryClient.setQueryData<KanbanBucketWithItems[]>(BOARD_KEY, (old) =>
        old?.map((b) =>
          b.id === bucketId ? { ...b, items: [...b.items, tempItem] } : b,
        ),
      );
      return { previous };
    },
    onSuccess: () => {
      setNewItemTitle("");
      setAddingToBucket(null);
    },
    onError: (e: Error, _, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(BOARD_KEY, ctx.previous);
      toast({ title: "Error", description: e.message, variant: "destructive" });
    },
    onSettled: () => invalidateBoard(),
  });

  const moveItem = useMutation({
    mutationFn: async ({
      itemId,
      bucketId,
    }: {
      itemId: number;
      bucketId: number;
    }) => {
      const res = await apiRequest(
        "PATCH",
        `/api/admin/kanban/items/${itemId}`,
        { bucketId },
      );
      return res.json();
    },
    onMutate: async ({ itemId, bucketId }) => {
      await queryClient.cancelQueries({ queryKey: BOARD_KEY });
      const previous =
        queryClient.getQueryData<KanbanBucketWithItems[]>(BOARD_KEY);
      queryClient.setQueryData<KanbanBucketWithItems[]>(BOARD_KEY, (old) => {
        if (!old) return old;
        let movedItem: KanbanItemWithDetails | undefined;
        const without = old.map((b) => ({
          ...b,
          items: b.items.filter((i) => {
            if (i.id === itemId) {
              movedItem = { ...i, bucketId };
              return false;
            }
            return true;
          }),
        }));
        return without.map((b) =>
          b.id === bucketId && movedItem
            ? { ...b, items: [...b.items, movedItem] }
            : b,
        );
      });
      return { previous };
    },
    onError: (e: Error, _, ctx) => {
      if (ctx?.previous) queryClient.setQueryData(BOARD_KEY, ctx.previous);
      toast({
        title: "Error moving item",
        description: e.message,
        variant: "destructive",
      });
    },
    onSettled: () => invalidateBoard(),
  });

  const createLabel = useMutation({
    mutationFn: async (data: { name: string; color: string }) => {
      const res = await apiRequest("POST", "/api/admin/kanban/labels", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/kanban/labels"] });
      setNewLabelName("");
      setNewLabelColor(LABEL_COLORS[0]);
      toast({ title: "Label created" });
    },
    onError: (e: Error) =>
      toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const deleteLabel = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/admin/kanban/labels/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/admin/kanban/labels"] });
      invalidateBoard();
    },
    onError: (e: Error) =>
      toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const openItemDetail = (item: KanbanItemWithDetails) => {
    setSelectedItemId(item.id);
    setItemDialogOpen(true);
  };

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    setActiveCardId(null);
    if (!over || !board) return;
    const itemId = Number(active.id);
    const targetBucketId = Number(String(over.id).replace("col-", ""));
    const currentBucket = board.find((b) =>
      b.items.some((i) => i.id === itemId),
    );
    if (currentBucket && currentBucket.id !== targetBucketId) {
      moveItem.mutate({ itemId, bucketId: targetBucketId });
    }
  };

  if (isLoading) {
    return (
      <div className="flex gap-4 overflow-x-auto pb-4">
        {[1, 2, 3].map((i) => (
          <Skeleton key={i} className="h-64 w-72 flex-shrink-0 rounded-lg" />
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between flex-wrap gap-2">
        <p className="text-sm text-muted-foreground">
          {board?.length ?? 0} bucket{(board?.length ?? 0) !== 1 ? "s" : ""}
        </p>
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={() => setLabelDialogOpen(true)}
            data-testid="button-manage-labels"
          >
            <Tag className="w-4 h-4 mr-1" /> Labels
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setBucketDialogOpen(true)}
            data-testid="button-manage-buckets"
          >
            <Kanban className="w-4 h-4 mr-1" /> Buckets
          </Button>
        </div>
      </div>

      {!board || board.length === 0 ? (
        <Card>
          <CardContent className="py-16 text-center">
            <Kanban className="w-12 h-12 mx-auto text-muted-foreground mb-3" />
            <p className="text-muted-foreground text-sm">
              No buckets yet. Create one to get started.
            </p>
          </CardContent>
        </Card>
      ) : (
        <DndContext
          onDragStart={({ active }) => setActiveCardId(Number(active.id))}
          onDragEnd={handleDragEnd}
          onDragCancel={() => setActiveCardId(null)}
        >
          <div className="flex gap-4 overflow-x-auto pb-4 min-h-[60vh]">
            {board.map((bucket) => (
              <KanbanColumn
                key={bucket.id}
                bucket={bucket}
                onAddItem={() => setAddingToBucket(bucket.id)}
                onClickItem={openItemDetail}
                addingToBucket={addingToBucket}
                newItemTitle={newItemTitle}
                setNewItemTitle={setNewItemTitle}
                onCreateItem={() =>
                  createItem.mutate({
                    bucketId: bucket.id,
                    title: newItemTitle,
                  })
                }
                onCancelAdd={() => {
                  setAddingToBucket(null);
                  setNewItemTitle("");
                }}
                isCreating={createItem.isPending}
                activeCardId={activeCardId}
              />
            ))}
          </div>
          <DragOverlay>
            {activeCard ? (
              <div className="rotate-2 opacity-90 shadow-xl">
                <KanbanCard item={activeCard} onClick={() => {}} isDragging />
              </div>
            ) : null}
          </DragOverlay>
        </DndContext>
      )}

      {/* Bucket Management Dialog */}
      <Dialog
        open={bucketDialogOpen}
        onOpenChange={(v) => {
          setBucketDialogOpen(v);
          if (!v) {
            setEditingBucket(null);
            setConfirmDeleteBucketId(null);
          }
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Kanban className="w-4 h-4" /> Manage Buckets
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            {/* Existing buckets list */}
            <div className="space-y-1.5 max-h-52 overflow-y-auto">
              {(!board || board.length === 0) && (
                <p className="text-xs text-muted-foreground text-center py-4">
                  No buckets yet. Create one below.
                </p>
              )}
              {board?.map((b) => (
                <div key={b.id} data-testid={`bucket-row-${b.id}`}>
                  {confirmDeleteBucketId === b.id ? (
                    <div className="flex items-center gap-2 rounded-md px-2 py-1.5 bg-destructive/10 border border-destructive/30">
                      <span className="text-xs text-destructive flex-1">
                        Delete "{b.name}"
                        {b.items.length > 0
                          ? ` and ${b.items.length} item${b.items.length !== 1 ? "s" : ""}`
                          : ""}
                        ?
                      </span>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="h-6 px-2 text-xs"
                        onClick={() => setConfirmDeleteBucketId(null)}
                      >
                        No
                      </Button>
                      <Button
                        size="sm"
                        variant="destructive"
                        className="h-6 px-2 text-xs"
                        disabled={deleteBucket.isPending}
                        onClick={() => {
                          deleteBucket.mutate(b.id);
                          setConfirmDeleteBucketId(null);
                        }}
                        data-testid={`button-confirm-delete-bucket-${b.id}`}
                      >
                        {deleteBucket.isPending ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          "Yes, delete"
                        )}
                      </Button>
                    </div>
                  ) : editingBucket?.id === b.id ? (
                    <div className="rounded-md border px-2 py-2 space-y-2 bg-muted/30">
                      <Input
                        autoFocus
                        value={bucketName}
                        onChange={(e) => setBucketName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter" && bucketName.trim()) {
                            updateBucket.mutate({
                              id: b.id,
                              name: bucketName.trim(),
                              color: bucketColor,
                            });
                            setEditingBucket(null);
                          }
                          if (e.key === "Escape") setEditingBucket(null);
                        }}
                        className="h-7 text-xs"
                        data-testid={`input-edit-bucket-${b.id}`}
                      />
                      <div className="flex flex-wrap gap-1.5">
                        {BUCKET_COLORS.map((c) => (
                          <button
                            key={c}
                            className={`w-5 h-5 rounded-full border-2 transition-transform ${bucketColor === c ? "border-foreground scale-110" : "border-transparent"}`}
                            style={{ backgroundColor: c }}
                            onClick={() => setBucketColor(c)}
                          />
                        ))}
                      </div>
                      <div className="flex gap-1">
                        <Button
                          size="sm"
                          className="h-6 text-xs px-2"
                          disabled={
                            !bucketName.trim() || updateBucket.isPending
                          }
                          onClick={() => {
                            updateBucket.mutate({
                              id: b.id,
                              name: bucketName.trim(),
                              color: bucketColor,
                            });
                            setEditingBucket(null);
                          }}
                          data-testid={`button-save-bucket-${b.id}`}
                        >
                          {updateBucket.isPending ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            "Save"
                          )}
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          className="h-6 text-xs px-2"
                          onClick={() => setEditingBucket(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 rounded-md px-2 py-1.5 hover:bg-muted/40">
                      <div
                        className="w-3 h-3 rounded-full flex-shrink-0"
                        style={{ backgroundColor: b.color ?? "#6366f1" }}
                      />
                      <span className="text-sm flex-1 truncate">{b.name}</span>
                      <Badge
                        variant="secondary"
                        className="text-xs px-1.5 py-0"
                      >
                        {b.items.length}
                      </Badge>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 flex-shrink-0"
                        onClick={() => {
                          setEditingBucket(b);
                          setBucketName(b.name);
                          setBucketColor(b.color ?? BUCKET_COLORS[0]);
                        }}
                        data-testid={`button-edit-bucket-${b.id}`}
                      >
                        <Pencil className="w-3 h-3" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6 flex-shrink-0"
                        onClick={() => setConfirmDeleteBucketId(b.id)}
                        data-testid={`button-delete-bucket-${b.id}`}
                      >
                        <Trash2 className="w-3 h-3 text-destructive" />
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>

            <div className="border-t pt-3 space-y-2">
              <p className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Add new bucket
              </p>
              <Input
                placeholder="e.g. In Progress"
                value={newBucketName}
                onChange={(e) => setNewBucketName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && newBucketName.trim()) {
                    createBucket.mutate({
                      name: newBucketName.trim(),
                      color: newBucketColor,
                      sortOrder: (board?.length ?? 0) * 10,
                    });
                    setNewBucketName("");
                    setNewBucketColor(BUCKET_COLORS[0]);
                  }
                }}
                data-testid="input-new-bucket-name"
              />
              <div className="flex flex-wrap gap-1.5">
                {BUCKET_COLORS.map((c) => (
                  <button
                    key={c}
                    className={`w-5 h-5 rounded-full border-2 transition-transform ${newBucketColor === c ? "border-foreground scale-110" : "border-transparent"}`}
                    style={{ backgroundColor: c }}
                    onClick={() => setNewBucketColor(c)}
                    data-testid={`color-new-${c}`}
                  />
                ))}
              </div>
              <Button
                size="sm"
                className="w-full"
                disabled={!newBucketName.trim() || createBucket.isPending}
                onClick={() => {
                  createBucket.mutate({
                    name: newBucketName.trim(),
                    color: newBucketColor,
                    sortOrder: (board?.length ?? 0) * 10,
                  });
                  setNewBucketName("");
                  setNewBucketColor(BUCKET_COLORS[0]);
                }}
                data-testid="button-create-bucket"
              >
                {createBucket.isPending ? (
                  <Loader2 className="w-3 h-3 animate-spin mr-1" />
                ) : (
                  <Plus className="w-3 h-3 mr-1" />
                )}
                Create Bucket
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Label Management Dialog */}
      <Dialog
        open={labelDialogOpen}
        onOpenChange={(v) => {
          setLabelDialogOpen(v);
          if (!v) setConfirmDeleteLabelId(null);
        }}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Tag className="w-4 h-4" /> Manage Labels
            </DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {allLabels.length === 0 && (
                <p className="text-xs text-muted-foreground text-center py-4">
                  No labels yet. Create one below.
                </p>
              )}
              {allLabels.map((label) => (
                <div key={label.id} data-testid={`label-row-${label.id}`}>
                  {confirmDeleteLabelId === label.id ? (
                    <div className="flex items-center gap-2 rounded-md px-2 py-1.5 bg-destructive/10 border border-destructive/30">
                      <span className="text-xs text-destructive flex-1">
                        Delete "{label.name}"?
                      </span>
                      <Button
                        variant="destructive"
                        size="sm"
                        className="h-6 text-xs px-2"
                        disabled={deleteLabel.isPending}
                        onClick={() => {
                          deleteLabel.mutate(label.id);
                          setConfirmDeleteLabelId(null);
                        }}
                        data-testid={`button-confirm-delete-label-${label.id}`}
                      >
                        {deleteLabel.isPending ? (
                          <Loader2 className="w-3 h-3 animate-spin" />
                        ) : (
                          "Delete"
                        )}
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-6 text-xs px-2"
                        onClick={() => setConfirmDeleteLabelId(null)}
                      >
                        Cancel
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2 rounded-md px-2 py-1.5 bg-muted/30">
                      <div
                        className="w-3 h-3 rounded-full flex-shrink-0"
                        style={{ backgroundColor: label.color ?? "#6366f1" }}
                      />
                      <span className="text-sm flex-1">{label.name}</span>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-6 w-6"
                        onClick={() => setConfirmDeleteLabelId(label.id)}
                        data-testid={`button-delete-label-${label.id}`}
                      >
                        <Trash2 className="w-3 h-3 text-destructive" />
                      </Button>
                    </div>
                  )}
                </div>
              ))}
            </div>
            <div className="border-t pt-3 space-y-3">
              <Label className="text-xs font-medium">New Label</Label>
              <Input
                placeholder="Label name…"
                value={newLabelName}
                onChange={(e) => setNewLabelName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && newLabelName.trim())
                    createLabel.mutate({
                      name: newLabelName.trim(),
                      color: newLabelColor,
                    });
                }}
                data-testid="input-new-label-name"
              />
              <div className="flex flex-wrap gap-1.5">
                {LABEL_COLORS.map((c) => (
                  <button
                    key={c}
                    className={`w-6 h-6 rounded-full border-2 transition-transform ${newLabelColor === c ? "border-foreground scale-110" : "border-transparent"}`}
                    style={{ backgroundColor: c }}
                    onClick={() => setNewLabelColor(c)}
                  />
                ))}
              </div>
              <Button
                size="sm"
                className="w-full"
                disabled={!newLabelName.trim() || createLabel.isPending}
                onClick={() =>
                  createLabel.mutate({
                    name: newLabelName.trim(),
                    color: newLabelColor,
                  })
                }
                data-testid="button-create-label"
              >
                {createLabel.isPending ? (
                  <Loader2 className="w-3 h-3 animate-spin mr-1" />
                ) : (
                  <Plus className="w-3 h-3 mr-1" />
                )}
                Create Label
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>

      {/* Item Detail Dialog */}
      {selectedItem && board && (
        <ItemDetailDialog
          key={selectedItemId}
          item={selectedItem}
          board={board}
          adminUsers={adminUsers}
          allLabels={allLabels}
          open={itemDialogOpen}
          onClose={() => {
            setItemDialogOpen(false);
            setSelectedItemId(null);
          }}
          onUpdate={() => invalidateBoard()}
        />
      )}
    </div>
  );
}

function KanbanColumn({
  bucket,
  onAddItem,
  onClickItem,
  addingToBucket,
  newItemTitle,
  setNewItemTitle,
  onCreateItem,
  onCancelAdd,
  isCreating,
  activeCardId,
}: {
  bucket: KanbanBucketWithItems;
  onAddItem: () => void;
  onClickItem: (item: KanbanItemWithDetails) => void;
  addingToBucket: number | null;
  newItemTitle: string;
  setNewItemTitle: (v: string) => void;
  onCreateItem: () => void;
  onCancelAdd: () => void;
  isCreating: boolean;
  activeCardId: number | null;
}) {
  const isAdding = addingToBucket === bucket.id;
  const { setNodeRef, isOver } = useDroppable({ id: `col-${bucket.id}` });

  return (
    <div
      className="flex-shrink-0 w-72 flex flex-col rounded-lg border bg-muted/20"
      data-testid={`kanban-column-${bucket.id}`}
    >
      <div className="flex items-center gap-2 p-3 border-b">
        <div
          className="w-3 h-3 rounded-full flex-shrink-0"
          style={{ backgroundColor: bucket.color ?? "#6366f1" }}
        />
        <span
          className="font-semibold text-sm flex-1 truncate"
          data-testid={`text-bucket-name-${bucket.id}`}
        >
          {bucket.name}
        </span>
        <Badge variant="secondary" className="text-xs px-1.5 py-0">
          {bucket.items.length}
        </Badge>
      </div>

      <div
        ref={setNodeRef}
        className={`flex-1 overflow-y-auto p-2 space-y-2 max-h-[55vh] transition-colors ${isOver ? "bg-primary/5 rounded-b-lg" : ""}`}
      >
        {bucket.items.map((item) => (
          <DraggableCard
            key={item.id}
            item={item}
            onClick={() => onClickItem(item)}
            isDimmed={activeCardId !== null && activeCardId !== item.id}
          />
        ))}

        {isAdding && (
          <div className="space-y-1.5 p-2 rounded-md border bg-background">
            <Input
              autoFocus
              placeholder="Item title…"
              value={newItemTitle}
              onChange={(e) => setNewItemTitle(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && newItemTitle.trim()) onCreateItem();
                if (e.key === "Escape") onCancelAdd();
              }}
              data-testid={`input-new-item-${bucket.id}`}
            />
            <div className="flex gap-1">
              <Button
                size="sm"
                className="h-7 text-xs"
                disabled={!newItemTitle.trim() || isCreating}
                onClick={onCreateItem}
                data-testid={`button-create-item-${bucket.id}`}
              >
                {isCreating ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  "Add"
                )}
              </Button>
              <Button
                size="sm"
                variant="ghost"
                className="h-7 text-xs"
                onClick={onCancelAdd}
              >
                Cancel
              </Button>
            </div>
          </div>
        )}
      </div>

      <div className="p-2 border-t">
        <Button
          variant="ghost"
          size="sm"
          className="w-full text-xs h-7 text-muted-foreground"
          onClick={onAddItem}
          data-testid={`button-add-item-${bucket.id}`}
        >
          <Plus className="w-3 h-3 mr-1" /> Add item
        </Button>
      </div>
    </div>
  );
}

function DraggableCard({
  item,
  onClick,
  isDimmed,
}: {
  item: KanbanItemWithDetails;
  onClick: () => void;
  isDimmed?: boolean;
}) {
  const { attributes, listeners, setNodeRef, transform, isDragging } =
    useDraggable({ id: item.id });
  const style = transform
    ? { transform: CSS.Translate.toString(transform) }
    : undefined;
  return (
    <div
      ref={setNodeRef}
      style={style}
      {...attributes}
      className={`transition-opacity ${isDragging ? "opacity-30" : isDimmed ? "opacity-50" : "opacity-100"}`}
    >
      <KanbanCard item={item} onClick={onClick} dragListeners={listeners} />
    </div>
  );
}

function KanbanCard({
  item,
  onClick,
  isDragging,
  dragListeners,
}: {
  item: KanbanItemWithDetails;
  onClick: () => void;
  isDragging?: boolean;
  dragListeners?: Record<string, unknown>;
}) {
  const isOverdue = item.dueDate && new Date(item.dueDate) < new Date();
  const completedSubs = item.subtasks.filter((s) => s.isCompleted).length;

  return (
    <div
      className={`rounded-md border bg-background p-2.5 cursor-pointer hover:shadow-sm transition-shadow ${isDragging ? "shadow-xl" : ""}`}
      onClick={onClick}
      data-testid={`kanban-card-${item.id}`}
    >
      <div className="flex items-start gap-1.5">
        <div
          className="flex-shrink-0 mt-0.5 cursor-grab active:cursor-grabbing text-muted-foreground/40 hover:text-muted-foreground"
          {...(dragListeners as any)}
          onClick={(e) => e.stopPropagation()}
          data-testid={`drag-handle-${item.id}`}
        >
          <GripVertical className="w-3.5 h-3.5" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium leading-snug mb-1 line-clamp-2">
            {item.title}
          </div>
          {item.description && (
            <div className="text-xs text-muted-foreground line-clamp-2 mb-1.5">
              {item.description}
            </div>
          )}
          {item.labels && item.labels.length > 0 && (
            <div className="flex flex-wrap gap-1 mb-1.5">
              {item.labels.map((il) => (
                <span
                  key={il.id}
                  className="inline-flex items-center text-[10px] font-medium px-1.5 py-0.5 rounded-full text-white"
                  style={{ backgroundColor: il.label.color ?? "#6366f1" }}
                >
                  {il.label.name}
                </span>
              ))}
            </div>
          )}
          <div className="flex flex-wrap items-center gap-2 mt-1">
            {item.dueDate && (
              <span
                className={`flex items-center gap-1 text-xs ${isOverdue ? "text-destructive" : "text-muted-foreground"}`}
              >
                <Calendar className="w-3 h-3" />
                {new Date(item.dueDate).toLocaleDateString()}
              </span>
            )}
            {item.subtasks.length > 0 && (
              <span
                className={`flex items-center gap-1 text-xs ${completedSubs === item.subtasks.length ? "text-green-600" : "text-muted-foreground"}`}
              >
                <CheckSquare className="w-3 h-3" />
                {completedSubs}/{item.subtasks.length}
              </span>
            )}
            {item.attachments && item.attachments.length > 0 && (
              <span className="flex items-center gap-1 text-xs text-muted-foreground">
                <Paperclip className="w-3 h-3" />
                {item.attachments.length}
              </span>
            )}
            {item.assignees.length > 0 && (
              <div className="flex -space-x-1 ml-auto">
                {item.assignees.slice(0, 3).map((a) => (
                  <div
                    key={a.id}
                    className="w-5 h-5 rounded-full bg-primary text-primary-foreground flex items-center justify-center text-[9px] font-bold border border-background"
                    title={a.user.displayName ?? a.user.username}
                  >
                    {(a.user.displayName ?? a.user.username)
                      .charAt(0)
                      .toUpperCase()}
                  </div>
                ))}
                {item.assignees.length > 3 && (
                  <div className="w-5 h-5 rounded-full bg-muted text-muted-foreground flex items-center justify-center text-[9px] border border-background">
                    +{item.assignees.length - 3}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

function ItemDetailDialog({
  item,
  board,
  adminUsers,
  allLabels,
  open,
  onClose,
  onUpdate,
}: {
  item: KanbanItemWithDetails;
  board: KanbanBucketWithItems[];
  adminUsers: User[];
  allLabels: KanbanLabel[];
  open: boolean;
  onClose: () => void;
  onUpdate: () => void;
}) {
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [title, setTitle] = useState(item.title);
  const [description, setDescription] = useState(item.description ?? "");
  const [dueDate, setDueDate] = useState(
    item.dueDate ? new Date(item.dueDate).toISOString().split("T")[0] : "",
  );
  const [bucketId, setBucketId] = useState(String(item.bucketId));
  const [newSubtask, setNewSubtask] = useState("");
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [confirmDeleteAttachmentId, setConfirmDeleteAttachmentId] = useState<
    number | null
  >(null);

  const updateItem = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest(
        "PATCH",
        `/api/admin/kanban/items/${item.id}`,
        data,
      );
      return res.json();
    },
    onSuccess: () => {
      onUpdate();
      toast({ title: "Item updated" });
    },
    onError: (e: Error) =>
      toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const deleteItem = useMutation({
    mutationFn: async () => {
      await apiRequest("DELETE", `/api/admin/kanban/items/${item.id}`);
    },
    onSuccess: () => {
      onUpdate();
      onClose();
      toast({ title: "Item deleted" });
    },
    onError: (e: Error) =>
      toast({ title: "Error", description: e.message, variant: "destructive" }),
  });

  const BK = ["/api/admin/kanban/board"] as const;

  const patchItem =
    (updateFn: (i: KanbanItemWithDetails) => KanbanItemWithDetails) =>
    async (): Promise<{ previous: KanbanBucketWithItems[] | undefined }> => {
      await queryClient.cancelQueries({ queryKey: BK });
      const previous = queryClient.getQueryData<KanbanBucketWithItems[]>(BK);
      queryClient.setQueryData<KanbanBucketWithItems[]>(BK, (old) =>
        old?.map((b) => ({
          ...b,
          items: b.items.map((i) => (i.id === item.id ? updateFn(i) : i)),
        })),
      );
      return { previous };
    };

  const rollback = (ctx: any) => {
    if (ctx?.previous) queryClient.setQueryData(BK, ctx.previous);
  };
  const settle = () => onUpdate();

  const addAssignee = useMutation({
    mutationFn: async (userId: number) => {
      const res = await apiRequest(
        "POST",
        `/api/admin/kanban/items/${item.id}/assignees`,
        { userId },
      );
      return res.json();
    },
    onMutate: async (userId) => {
      const user = adminUsers.find((u) => u.id === userId);
      return patchItem((i) =>
        user
          ? {
              ...i,
              assignees: [
                ...i.assignees,
                {
                  id: -Date.now(),
                  itemId: i.id,
                  userId,
                  user: {
                    id: user.id,
                    username: user.username,
                    displayName: user.displayName ?? null,
                  },
                },
              ],
            }
          : i,
      )();
    },
    onError: (e: Error, _, ctx) => {
      rollback(ctx);
      toast({ title: "Error", description: e.message, variant: "destructive" });
    },
    onSettled: settle,
  });

  const removeAssignee = useMutation({
    mutationFn: async (userId: number) => {
      await apiRequest(
        "DELETE",
        `/api/admin/kanban/items/${item.id}/assignees/${userId}`,
      );
    },
    onMutate: async (userId) =>
      patchItem((i) => ({
        ...i,
        assignees: i.assignees.filter((a) => a.userId !== userId),
      }))(),
    onError: (e: Error, _, ctx) => {
      rollback(ctx);
      toast({ title: "Error", description: e.message, variant: "destructive" });
    },
    onSettled: settle,
  });

  const addSubtask = useMutation({
    mutationFn: async (taskTitle: string) => {
      const res = await apiRequest("POST", "/api/admin/kanban/subtasks", {
        itemId: item.id,
        title: taskTitle,
        sortOrder: item.subtasks.length * 10,
      });
      return res.json();
    },
    onMutate: async (taskTitle) => {
      const temp = {
        id: -Date.now(),
        itemId: item.id,
        title: taskTitle,
        isCompleted: false,
        sortOrder: item.subtasks.length * 10,
      };
      return patchItem((i) => ({ ...i, subtasks: [...i.subtasks, temp] }))();
    },
    onSuccess: () => setNewSubtask(""),
    onError: (e: Error, _, ctx) => {
      rollback(ctx);
      toast({ title: "Error", description: e.message, variant: "destructive" });
    },
    onSettled: settle,
  });

  const toggleSubtask = useMutation({
    mutationFn: async ({
      id,
      isCompleted,
    }: {
      id: number;
      isCompleted: boolean;
    }) => {
      const res = await apiRequest(
        "PATCH",
        `/api/admin/kanban/subtasks/${id}`,
        { isCompleted },
      );
      return res.json();
    },
    onMutate: async ({ id, isCompleted }) =>
      patchItem((i) => ({
        ...i,
        subtasks: i.subtasks.map((s) =>
          s.id === id ? { ...s, isCompleted } : s,
        ),
      }))(),
    onError: (_e, _, ctx) => rollback(ctx),
    onSettled: settle,
  });

  const deleteSubtask = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/admin/kanban/subtasks/${id}`);
    },
    onMutate: async (id) =>
      patchItem((i) => ({
        ...i,
        subtasks: i.subtasks.filter((s) => s.id !== id),
      }))(),
    onError: (_e, _, ctx) => rollback(ctx),
    onSettled: settle,
  });

  const toggleLabel = useMutation({
    mutationFn: async ({
      labelId,
      assigned,
    }: {
      labelId: number;
      assigned: boolean;
    }) => {
      if (assigned) {
        await apiRequest(
          "DELETE",
          `/api/admin/kanban/items/${item.id}/labels/${labelId}`,
        );
      } else {
        await apiRequest("POST", `/api/admin/kanban/items/${item.id}/labels`, {
          labelId,
        });
      }
    },
    onMutate: async ({ labelId, assigned }) => {
      const label = allLabels.find((l) => l.id === labelId);
      return patchItem((i) =>
        assigned
          ? { ...i, labels: i.labels.filter((il) => il.labelId !== labelId) }
          : label
            ? {
                ...i,
                labels: [
                  ...i.labels,
                  { id: -Date.now(), itemId: i.id, labelId, label },
                ],
              }
            : i,
      )();
    },
    onError: (e: Error, _, ctx) => {
      rollback(ctx);
      toast({ title: "Error", description: e.message, variant: "destructive" });
    },
    onSettled: settle,
  });

  const deleteAttachment = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/admin/kanban/attachments/${id}`);
    },
    onMutate: async (id) =>
      patchItem((i) => ({
        ...i,
        attachments: i.attachments.filter((a) => a.id !== id),
      }))(),
    onError: (e: Error, _, ctx) => {
      rollback(ctx);
      toast({ title: "Error", description: e.message, variant: "destructive" });
    },
    onSettled: settle,
  });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingFile(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("itemId", String(item.id));
      const res = await fetch("/api/admin/kanban/attachments", {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      if (!res.ok) throw new Error("Upload failed");
      onUpdate();
      toast({ title: "File attached" });
    } catch (err: any) {
      toast({
        title: "Upload failed",
        description: err.message,
        variant: "destructive",
      });
    } finally {
      setUploadingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const saveChanges = () => {
    updateItem.mutate({
      title: title.trim() || item.title,
      description: description || null,
      dueDate: dueDate || null,
      bucketId: Number(bucketId),
    });
  };

  const assignedUserIds = new Set(item.assignees.map((a) => a.userId));
  const assignedLabelIds = new Set(item.labels.map((il) => il.labelId));
  const completedSubs = item.subtasks.filter((s) => s.isCompleted).length;

  return (
    <Dialog open={open} onOpenChange={(v) => !v && onClose()}>
      <DialogContent
        className="max-w-lg max-h-[90vh] overflow-y-auto"
        data-testid="dialog-item-detail"
      >
        <DialogHeader>
          <DialogTitle className="text-base">Item Details</DialogTitle>
        </DialogHeader>

        <div className="space-y-4 py-1">
          <div>
            <Label>Title</Label>
            <Input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              data-testid="input-item-title"
            />
          </div>

          <div>
            <Label>Description</Label>
            <Textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              placeholder="Add a description…"
              data-testid="input-item-description"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <Label className="flex items-center gap-1">
                <Calendar className="w-3 h-3" /> Due Date
              </Label>
              <Input
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                data-testid="input-item-due-date"
              />
            </div>
            <div>
              <Label className="flex items-center gap-1">
                <MoveRight className="w-3 h-3" /> Bucket
              </Label>
              <Select value={bucketId} onValueChange={setBucketId}>
                <SelectTrigger data-testid="select-item-bucket">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {board.map((b) => (
                    <SelectItem key={b.id} value={String(b.id)}>
                      <span className="flex items-center gap-1.5">
                        <span
                          className="w-2.5 h-2.5 rounded-full inline-block"
                          style={{ backgroundColor: b.color ?? "#6366f1" }}
                        />
                        {b.name}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <Button
            size="sm"
            onClick={saveChanges}
            disabled={updateItem.isPending}
            data-testid="button-save-item"
          >
            {updateItem.isPending ? (
              <Loader2 className="w-3 h-3 animate-spin mr-1" />
            ) : null}
            Save Changes
          </Button>

          {/* Labels */}
          {allLabels.length > 0 && (
            <div>
              <Label className="flex items-center gap-1 mb-2">
                <Tag className="w-3 h-3" /> Labels
              </Label>
              <div className="flex flex-wrap gap-1.5">
                {allLabels.map((label) => {
                  const assigned = assignedLabelIds.has(label.id);
                  return (
                    <button
                      key={label.id}
                      onClick={() =>
                        toggleLabel.mutate({ labelId: label.id, assigned })
                      }
                      className={`inline-flex items-center gap-1 text-xs font-medium px-2 py-1 rounded-full border-2 transition-all ${assigned ? "text-white border-transparent" : "bg-transparent border-transparent opacity-50 hover:opacity-80"}`}
                      style={
                        assigned
                          ? { backgroundColor: label.color ?? "#6366f1" }
                          : {
                              borderColor: label.color ?? "#6366f1",
                              color: label.color ?? "#6366f1",
                            }
                      }
                      data-testid={`label-toggle-${label.id}`}
                    >
                      {assigned && <Check className="w-2.5 h-2.5" />}
                      {label.name}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Assignees */}
          <div>
            <Label className="flex items-center gap-1 mb-2">
              <UserPlus className="w-3 h-3" /> Assignees
            </Label>
            <div className="space-y-1">
              {item.assignees.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between gap-2 rounded-md px-2 py-1 bg-muted/30"
                  data-testid={`assignee-${a.userId}`}
                >
                  <span className="text-sm">
                    {a.user.displayName ?? a.user.username}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-6 w-6"
                    onClick={() => removeAssignee.mutate(a.userId)}
                    data-testid={`button-remove-assignee-${a.userId}`}
                  >
                    <X className="w-3 h-3" />
                  </Button>
                </div>
              ))}
              {adminUsers.filter((u) => !assignedUserIds.has(u.id)).length >
                0 && (
                <Select
                  value=""
                  onValueChange={(v) => {
                    if (v) addAssignee.mutate(Number(v));
                  }}
                >
                  <SelectTrigger
                    className="h-8 text-xs"
                    data-testid="select-add-assignee"
                  >
                    <SelectValue placeholder="+ Add assignee" />
                  </SelectTrigger>
                  <SelectContent>
                    {adminUsers
                      .filter((u) => !assignedUserIds.has(u.id))
                      .map((u) => (
                        <SelectItem key={u.id} value={String(u.id)}>
                          {u.displayName ?? u.username} ({u.role})
                        </SelectItem>
                      ))}
                  </SelectContent>
                </Select>
              )}
              {adminUsers.length === 0 && (
                <p className="text-xs text-muted-foreground">
                  No admins/moderators available to assign.
                </p>
              )}
            </div>
          </div>

          {/* Subtasks */}
          <div>
            <Label className="flex items-center gap-1 mb-2">
              <CheckSquare className="w-3 h-3" />
              Subtasks{" "}
              {item.subtasks.length > 0 && (
                <span className="text-muted-foreground font-normal">
                  ({completedSubs}/{item.subtasks.length})
                </span>
              )}
            </Label>
            <div className="space-y-1 mb-2">
              {item.subtasks.map((sub) => (
                <div
                  key={sub.id}
                  className="flex items-center gap-2 group rounded-md px-1 py-0.5 hover:bg-muted/30"
                  data-testid={`subtask-${sub.id}`}
                >
                  <button
                    className="flex-shrink-0"
                    onClick={() =>
                      toggleSubtask.mutate({
                        id: sub.id,
                        isCompleted: !sub.isCompleted,
                      })
                    }
                    data-testid={`button-toggle-subtask-${sub.id}`}
                  >
                    {sub.isCompleted ? (
                      <CheckSquare className="w-4 h-4 text-green-600" />
                    ) : (
                      <Square className="w-4 h-4 text-muted-foreground" />
                    )}
                  </button>
                  <span
                    className={`text-sm flex-1 ${sub.isCompleted ? "line-through text-muted-foreground" : ""}`}
                  >
                    {sub.title}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="h-5 w-5 opacity-0 group-hover:opacity-100"
                    onClick={() => deleteSubtask.mutate(sub.id)}
                    data-testid={`button-delete-subtask-${sub.id}`}
                  >
                    <Trash2 className="w-3 h-3 text-destructive" />
                  </Button>
                </div>
              ))}
            </div>
            <div className="flex gap-1.5">
              <Input
                placeholder="New subtask…"
                value={newSubtask}
                onChange={(e) => setNewSubtask(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && newSubtask.trim())
                    addSubtask.mutate(newSubtask.trim());
                  if (e.key === "Escape") setNewSubtask("");
                }}
                className="h-8 text-sm"
                data-testid="input-new-subtask"
              />
              <Button
                size="sm"
                className="h-8"
                disabled={!newSubtask.trim() || addSubtask.isPending}
                onClick={() => addSubtask.mutate(newSubtask.trim())}
                data-testid="button-add-subtask"
              >
                {addSubtask.isPending ? (
                  <Loader2 className="w-3 h-3 animate-spin" />
                ) : (
                  <Plus className="w-3 h-3" />
                )}
              </Button>
            </div>
          </div>

          {/* Attachments */}
          <div>
            <Label className="flex items-center gap-1 mb-2">
              <Paperclip className="w-3 h-3" /> Attachments
            </Label>
            {item.attachments.length > 0 && (
              <div className="space-y-1 mb-2">
                {item.attachments.map((att) => (
                  <div key={att.id} data-testid={`attachment-${att.id}`}>
                    {confirmDeleteAttachmentId === att.id ? (
                      <div className="flex items-center gap-2 rounded-md px-2 py-1 bg-destructive/10 border border-destructive/30">
                        <span className="text-xs text-destructive flex-1 truncate">
                          Delete "{att.fileName}"?
                        </span>
                        <Button
                          variant="destructive"
                          size="sm"
                          className="h-6 text-xs px-2 flex-shrink-0"
                          disabled={deleteAttachment.isPending}
                          onClick={() => {
                            deleteAttachment.mutate(att.id);
                            setConfirmDeleteAttachmentId(null);
                          }}
                          data-testid={`button-confirm-delete-attachment-${att.id}`}
                        >
                          {deleteAttachment.isPending ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            "Delete"
                          )}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-6 text-xs px-2 flex-shrink-0"
                          onClick={() => setConfirmDeleteAttachmentId(null)}
                        >
                          Cancel
                        </Button>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 rounded-md px-2 py-1 bg-muted/30 group">
                        <Paperclip className="w-3 h-3 flex-shrink-0 text-muted-foreground" />
                        <a
                          href={att.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm text-primary hover:underline flex-1 truncate"
                          data-testid={`attachment-link-${att.id}`}
                        >
                          {att.fileName}
                        </a>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-5 w-5 opacity-0 group-hover:opacity-100"
                          onClick={() => setConfirmDeleteAttachmentId(att.id)}
                          data-testid={`button-delete-attachment-${att.id}`}
                        >
                          <Trash2 className="w-3 h-3 text-destructive" />
                        </Button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
            <div>
              <input
                ref={fileInputRef}
                type="file"
                className="hidden"
                onChange={handleFileUpload}
                data-testid="input-file-upload"
              />
              <Button
                size="sm"
                variant="outline"
                className="h-8 text-xs"
                disabled={uploadingFile}
                onClick={() => fileInputRef.current?.click()}
                data-testid="button-attach-file"
              >
                {uploadingFile ? (
                  <Loader2 className="w-3 h-3 animate-spin mr-1" />
                ) : (
                  <Upload className="w-3 h-3 mr-1" />
                )}
                Attach File
              </Button>
            </div>
          </div>
        </div>

        <DialogFooter className="sm:justify-between">
          {confirmDelete ? (
            <div className="flex w-full items-center gap-2">
              <span className="text-sm text-destructive flex-1">
                Delete this item?
              </span>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setConfirmDelete(false)}
              >
                Cancel
              </Button>
              <Button
                variant="destructive"
                size="sm"
                onClick={() => deleteItem.mutate()}
                disabled={deleteItem.isPending}
                data-testid="button-confirm-delete-item"
              >
                {deleteItem.isPending ? (
                  <Loader2 className="w-3 h-3 animate-spin mr-1" />
                ) : null}
                Yes, delete
              </Button>
            </div>
          ) : (
            <div className="flex w-full items-center justify-between">
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive hover:text-destructive"
                onClick={() => setConfirmDelete(true)}
                data-testid="button-delete-item"
              >
                <Trash2 className="w-3 h-3 mr-1" /> Delete
              </Button>
              <Button variant="ghost" size="sm" onClick={onClose}>
                Close
              </Button>
            </div>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
