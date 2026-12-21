import { useState, useRef } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { useAuth } from "@/hooks/use-auth";
import { Link, useParams, useLocation } from "wouter";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Separator } from "@/components/ui/separator";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  MessageSquare, Plus, ThumbsUp, ThumbsDown, Pin, Lock, ArrowLeft, Loader2, Trash2, Pencil, Paperclip, X, Image, Video, BarChart3, CheckCircle2
} from "lucide-react";
import type { ForumThread, ForumComment, ForumPollOption } from "@shared/schema";

type PollOptionWithVotes = ForumPollOption & { votes: number };
type PollData = {
  options: PollOptionWithVotes[];
  totalVotes: number;
  userVoteOptionId: number | null;
};

type ThreadWithMeta = ForumThread & {
  author: string;
  authorProfilePicture?: string | null;
  commentCount: number;
  likes: number;
  dislikes: number;
  userReaction?: string | null;
  hasPoll?: boolean;
  poll?: PollData | null;
};

type CommentWithMeta = ForumComment & {
  author: string;
  authorProfilePicture?: string | null;
  likes: number;
  dislikes: number;
  userReaction?: string | null;
};

function formatTimestamp(date: string | Date | null | undefined): string {
  if (!date) return "";
  const d = new Date(date);
  return d.toLocaleString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function isVideo(url: string): boolean {
  return /\.(mp4|webm|mov)$/i.test(url);
}

function AttachmentDisplay({ attachments }: { attachments?: string[] | null }) {
  if (!attachments || attachments.length === 0) return null;
  return (
    <div className="flex flex-wrap gap-2 mt-2">
      {attachments.map((url, i) =>
        isVideo(url) ? (
          <video
            key={i}
            src={url}
            controls
            className="max-w-xs max-h-64 rounded border"
            data-testid={`attachment-video-${i}`}
          />
        ) : (
          <a key={i} href={url} target="_blank" rel="noopener noreferrer">
            <img
              src={url}
              alt={`Attachment ${i + 1}`}
              className="max-w-xs max-h-64 rounded border object-cover cursor-pointer hover:opacity-90 transition-opacity"
              data-testid={`attachment-image-${i}`}
            />
          </a>
        )
      )}
    </div>
  );
}

function FilePickerButton({
  files,
  setFiles,
  inputRef,
}: {
  files: File[];
  setFiles: (files: File[]) => void;
  inputRef: React.RefObject<HTMLInputElement | null>;
}) {
  return (
    <div>
      <input
        ref={inputRef as React.RefObject<HTMLInputElement>}
        type="file"
        accept="image/*,video/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files) {
            setFiles([...files, ...Array.from(e.target.files)]);
          }
          e.target.value = "";
        }}
        data-testid="input-file-attachment"
      />
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => inputRef.current?.click()}
        data-testid="button-attach-file"
      >
        <Paperclip className="w-4 h-4 mr-1" />
        Attach
      </Button>
      {files.length > 0 && (
        <div className="flex flex-wrap gap-2 mt-2">
          {files.map((f, i) => (
            <div key={i} className="relative group">
              {f.type.startsWith("video/") ? (
                <div className="w-20 h-20 rounded border bg-muted flex items-center justify-center">
                  <Video className="w-6 h-6 text-muted-foreground" />
                </div>
              ) : (
                <img
                  src={URL.createObjectURL(f)}
                  alt={f.name}
                  className="w-20 h-20 rounded border object-cover"
                />
              )}
              <button
                type="button"
                className="absolute -top-1.5 -right-1.5 bg-destructive text-destructive-foreground rounded-full w-5 h-5 flex items-center justify-center text-xs opacity-0 group-hover:opacity-100 transition-opacity"
                onClick={() => setFiles(files.filter((_, j) => j !== i))}
                data-testid={`button-remove-attachment-${i}`}
              >
                <X className="w-3 h-3" />
              </button>
              <span className="text-[10px] text-muted-foreground truncate block w-20 mt-0.5">{f.name}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function PollCreator({
  pollQuestion,
  setPollQuestion,
  pollOptions,
  setPollOptions,
  showPoll,
  setShowPoll,
}: {
  pollQuestion: string;
  setPollQuestion: (v: string) => void;
  pollOptions: string[];
  setPollOptions: (v: string[]) => void;
  showPoll: boolean;
  setShowPoll: (v: boolean) => void;
}) {
  if (!showPoll) {
    return (
      <Button
        type="button"
        variant="ghost"
        size="sm"
        onClick={() => {
          setShowPoll(true);
          if (pollOptions.length < 2) setPollOptions(["", ""]);
        }}
        data-testid="button-add-poll"
      >
        <BarChart3 className="w-4 h-4 mr-1" />
        Add Poll
      </Button>
    );
  }

  return (
    <div className="border rounded-md p-3 space-y-3 bg-muted/30">
      <div className="flex items-center justify-between">
        <span className="text-sm font-medium flex items-center gap-1.5">
          <BarChart3 className="w-4 h-4" />
          Poll
        </span>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => {
            setShowPoll(false);
            setPollQuestion("");
            setPollOptions(["", ""]);
          }}
          data-testid="button-remove-poll"
        >
          <X className="w-3.5 h-3.5" />
        </Button>
      </div>
      <Input
        placeholder="Poll question..."
        value={pollQuestion}
        onChange={(e) => setPollQuestion(e.target.value)}
        data-testid="input-poll-question"
      />
      <div className="space-y-2">
        {pollOptions.map((opt, i) => (
          <div key={i} className="flex items-center gap-2">
            <Input
              placeholder={`Option ${i + 1}`}
              value={opt}
              onChange={(e) => {
                const updated = [...pollOptions];
                updated[i] = e.target.value;
                setPollOptions(updated);
              }}
              data-testid={`input-poll-option-${i}`}
            />
            {pollOptions.length > 2 && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="shrink-0"
                onClick={() => setPollOptions(pollOptions.filter((_, j) => j !== i))}
                data-testid={`button-remove-poll-option-${i}`}
              >
                <X className="w-3.5 h-3.5" />
              </Button>
            )}
          </div>
        ))}
      </div>
      {pollOptions.length < 10 && (
        <Button
          type="button"
          variant="outline"
          size="sm"
          onClick={() => setPollOptions([...pollOptions, ""])}
          data-testid="button-add-poll-option"
        >
          <Plus className="w-3.5 h-3.5 mr-1" />
          Add Option
        </Button>
      )}
    </div>
  );
}

function PollDisplay({
  poll,
  threadId,
  isLocked,
}: {
  poll: PollData;
  threadId: number;
  isLocked?: boolean;
}) {
  const { toast } = useToast();
  const voteMutation = useMutation({
    mutationFn: async (optionId: number) => {
      const res = await apiRequest("POST", `/api/forums/${threadId}/vote`, { optionId });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/forums", String(threadId)] });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const hasVoted = poll.userVoteOptionId !== null;

  return (
    <div className="border rounded-md p-4 space-y-3 bg-muted/20 mt-3" data-testid="poll-container">
      <div className="flex items-center gap-2 text-sm font-medium">
        <BarChart3 className="w-4 h-4 text-primary" />
        <span className="text-xs text-muted-foreground">{poll.totalVotes} vote{poll.totalVotes !== 1 ? "s" : ""}</span>
      </div>
      <div className="space-y-2">
        {poll.options.map((opt) => {
          const pct = poll.totalVotes > 0 ? Math.round((opt.votes / poll.totalVotes) * 100) : 0;
          const isSelected = poll.userVoteOptionId === opt.id;

          return (
            <button
              key={opt.id}
              type="button"
              disabled={isLocked || voteMutation.isPending}
              className={`w-full text-left rounded-md border p-2.5 relative overflow-hidden transition-all ${
                isSelected
                  ? "border-primary ring-1 ring-primary/30"
                  : "border-border hover:border-primary/50"
              } ${isLocked ? "cursor-default" : "cursor-pointer"}`}
              onClick={() => !isLocked && voteMutation.mutate(opt.id)}
              data-testid={`poll-option-${opt.id}`}
            >
              <div
                className="absolute inset-y-0 left-0 bg-primary/10 transition-all"
                style={{ width: `${pct}%` }}
              />
              <div className="relative flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  {isSelected && <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />}
                  <span className="text-sm">{opt.text}</span>
                </div>
                <span className="text-xs text-muted-foreground font-medium shrink-0">{pct}%</span>
              </div>
            </button>
          );
        })}
      </div>
      {hasVoted && (
        <p className="text-xs text-muted-foreground">Click your choice again to remove your vote.</p>
      )}
    </div>
  );
}

export function ForumListPage() {
  const { isAuthenticated } = useAuth();
  const [showNew, setShowNew] = useState(false);
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [attachFiles, setAttachFiles] = useState<File[]>([]);
  const [showPoll, setShowPoll] = useState(false);
  const [pollQuestion, setPollQuestion] = useState("");
  const [pollOptions, setPollOptions] = useState<string[]>(["", ""]);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  const { data: threads, isLoading } = useQuery<ThreadWithMeta[]>({
    queryKey: ["/api/forums"],
  });

  const createThread = useMutation({
    mutationFn: async (data: { title: string; content: string; files: File[]; pollQuestion?: string; pollOptions?: string[] }) => {
      const formData = new FormData();
      formData.append("title", data.title);
      formData.append("content", data.content);
      data.files.forEach((f) => formData.append("attachments", f));
      if (data.pollQuestion && data.pollOptions && data.pollOptions.length >= 2) {
        formData.append("pollQuestion", data.pollQuestion);
        formData.append("pollOptions", JSON.stringify(data.pollOptions));
      }
      const res = await fetch("/api/forums", {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: "Failed to create thread" }));
        throw new Error(err.message);
      }
      return res.json();
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ["/api/forums"] });
      queryClient.invalidateQueries({ queryKey: ["/api/forums/recent"] });
      setShowNew(false);
      setTitle("");
      setContent("");
      setAttachFiles([]);
      setShowPoll(false);
      setPollQuestion("");
      setPollOptions(["", ""]);
      setLocation(`/forums/${data.id}`);
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  if (!isAuthenticated) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <MessageSquare className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
          <h2 className="text-xl font-bold mb-2" data-testid="text-forums-login-required">Forums</h2>
          <p className="text-muted-foreground mb-4">You must be logged in to view the forums.</p>
          <Link href="/login">
            <Button data-testid="button-forums-login">Log In to Continue</Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-4 flex-wrap">
        <h1 className="text-2xl font-bold" data-testid="text-forums-title">Forums</h1>
        <Button onClick={() => setShowNew(!showNew)} data-testid="button-new-thread">
          <Plus className="w-4 h-4 mr-1.5" />
          New Thread
        </Button>
      </div>

      {showNew && (
        <Card>
          <CardContent className="pt-4 space-y-3">
            <Input
              placeholder="Thread title..."
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              data-testid="input-thread-title"
            />
            <Textarea
              placeholder="What's on your mind?"
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={4}
              data-testid="input-thread-content"
            />
            <div className="flex items-center gap-2">
              <FilePickerButton files={attachFiles} setFiles={setAttachFiles} inputRef={fileInputRef} />
              <PollCreator
                showPoll={showPoll}
                setShowPoll={setShowPoll}
                pollQuestion={pollQuestion}
                setPollQuestion={setPollQuestion}
                pollOptions={pollOptions}
                setPollOptions={setPollOptions}
              />
            </div>
            <div className="flex items-center gap-2 justify-end">
              <Button variant="ghost" size="sm" onClick={() => { setShowNew(false); setAttachFiles([]); setShowPoll(false); setPollQuestion(""); setPollOptions(["", ""]); }} data-testid="button-cancel-thread">
                Cancel
              </Button>
              <Button
                size="sm"
                disabled={!title.trim() || !content.trim() || createThread.isPending || (showPoll && (!pollQuestion.trim() || pollOptions.filter(o => o.trim()).length < 2))}
                onClick={() => {
                  const validOptions = pollOptions.filter(o => o.trim());
                  createThread.mutate({
                    title: title.trim(),
                    content: content.trim(),
                    files: attachFiles,
                    ...(showPoll && pollQuestion.trim() && validOptions.length >= 2
                      ? { pollQuestion: pollQuestion.trim(), pollOptions: validOptions }
                      : {}),
                  });
                }}
                data-testid="button-submit-thread"
              >
                {createThread.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : null}
                Post Thread
              </Button>
            </div>
          </CardContent>
        </Card>
      )}

      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i}>
              <CardContent className="py-4">
                <Skeleton className="h-5 w-3/4 mb-2" />
                <Skeleton className="h-3 w-1/2" />
              </CardContent>
            </Card>
          ))}
        </div>
      ) : threads && threads.length > 0 ? (
        <div className="space-y-2">
          {threads.map((t) => (
            <Card
              key={t.id}
              className="cursor-pointer hover:bg-muted/30 transition-colors"
              data-testid={`thread-${t.id}`}
              onClick={() => setLocation(`/forums/${t.id}`)}
            >
              <CardContent className="py-3 px-4">
                <div className="flex items-start gap-3">
                  <Link href={`/user/${t.authorId}`} onClick={(e: React.MouseEvent) => e.stopPropagation()}>
                    <Avatar className="w-8 h-8 shrink-0 cursor-pointer hover:ring-2 hover:ring-primary/50 transition-all" data-testid={`avatar-thread-${t.id}`}>
                      <AvatarImage src={t.authorProfilePicture || undefined} alt={t.author} />
                      <AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">
                        {t.author.charAt(0).toUpperCase()}
                      </AvatarFallback>
                    </Avatar>
                  </Link>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {t.isPinned && (
                        <Pin className="w-3.5 h-3.5 text-primary shrink-0" />
                      )}
                      {t.isLocked && (
                        <Lock className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                      )}
                      <span className="font-medium text-sm truncate">{t.title}</span>
                      {t.hasPoll && (
                        <span className="flex items-center gap-0.5 text-muted-foreground" title="Has poll">
                          <BarChart3 className="w-3 h-3" />
                        </span>
                      )}
                      {t.attachments && t.attachments.length > 0 && (
                        <span className="flex items-center gap-0.5 text-muted-foreground">
                          <Image className="w-3 h-3" />
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                      <span>by <Link href={`/user/${t.authorId}`} onClick={(e: React.MouseEvent) => e.stopPropagation()}><span className="hover:underline hover:text-primary cursor-pointer" data-testid={`link-author-${t.id}`}>{t.author}</span></Link></span>
                      <span>{formatTimestamp(t.createdAt)}</span>
                    </div>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-muted-foreground shrink-0">
                    <span className="flex items-center gap-1">
                      <MessageSquare className="w-3.5 h-3.5" />
                      {t.commentCount}
                    </span>
                    <span className="flex items-center gap-1">
                      <ThumbsUp className="w-3.5 h-3.5" />
                      {t.likes}
                    </span>
                  </div>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="py-8 text-center">
            <p className="text-muted-foreground">No threads yet. Be the first to start a discussion!</p>
          </CardContent>
        </Card>
      )}
    </div>
  );
}

export function ForumThreadPage() {
  const params = useParams<{ id: string }>();
  const { user, isAuthenticated, isAdmin, isModerator } = useAuth();
  const [comment, setComment] = useState("");
  const [commentFiles, setCommentFiles] = useState<File[]>([]);
  const commentFileRef = useRef<HTMLInputElement>(null);
  const [editingThread, setEditingThread] = useState(false);
  const [editThreadTitle, setEditThreadTitle] = useState("");
  const [editThreadContent, setEditThreadContent] = useState("");
  const [editingCommentId, setEditingCommentId] = useState<number | null>(null);
  const [editCommentContent, setEditCommentContent] = useState("");
  const { toast } = useToast();
  const [, setLocation] = useLocation();

  const { data: thread, isLoading } = useQuery<ThreadWithMeta>({
    queryKey: ["/api/forums", params.id],
  });

  const { data: comments, isLoading: loadingComments } = useQuery<CommentWithMeta[]>({
    queryKey: ["/api/forums", params.id, "comments"],
  });

  const addComment = useMutation({
    mutationFn: async (data: { content: string; files: File[] }) => {
      const formData = new FormData();
      formData.append("content", data.content);
      formData.append("threadId", params.id!);
      data.files.forEach((f) => formData.append("attachments", f));
      const res = await fetch(`/api/forums/${params.id}/comments`, {
        method: "POST",
        body: formData,
        credentials: "include",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: "Failed to add comment" }));
        throw new Error(err.message);
      }
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/forums", params.id, "comments"] });
      queryClient.invalidateQueries({ queryKey: ["/api/forums"] });
      queryClient.invalidateQueries({ queryKey: ["/api/forums/recent"] });
      setComment("");
      setCommentFiles([]);
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const react = useMutation({
    mutationFn: async ({ type, threadId, commentId }: { type: string; threadId?: number; commentId?: number }) => {
      await apiRequest("POST", "/api/forums/react", { type, threadId, commentId });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/forums", params.id] });
      queryClient.invalidateQueries({ queryKey: ["/api/forums", params.id, "comments"] });
    },
  });

  const deleteThread = useMutation({
    mutationFn: async () => {
      await apiRequest("DELETE", `/api/forums/${params.id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/forums"] });
      setLocation("/forums");
    },
  });

  const editThread = useMutation({
    mutationFn: async (data: { title: string; content: string }) => {
      const res = await apiRequest("PATCH", `/api/forums/${params.id}`, data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/forums", params.id] });
      queryClient.invalidateQueries({ queryKey: ["/api/forums"] });
      setEditingThread(false);
      toast({ title: "Thread updated" });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const editCommentMutation = useMutation({
    mutationFn: async ({ id, content }: { id: number; content: string }) => {
      const res = await apiRequest("PATCH", `/api/forums/comments/${id}`, { content });
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/forums", params.id, "comments"] });
      setEditingCommentId(null);
      toast({ title: "Comment updated" });
    },
    onError: (err: Error) => {
      toast({ title: "Error", description: err.message, variant: "destructive" });
    },
  });

  const deleteComment = useMutation({
    mutationFn: async (commentId: number) => {
      await apiRequest("DELETE", `/api/forums/comments/${commentId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/forums", params.id, "comments"] });
    },
  });

  if (!isAuthenticated) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <p className="text-muted-foreground">You must be logged in to view the forums.</p>
          <Link href="/login"><Button className="mt-4">Log In</Button></Link>
        </CardContent>
      </Card>
    );
  }

  if (isLoading) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-8 w-48" />
        <Skeleton className="h-32 w-full" />
      </div>
    );
  }

  if (!thread) {
    return (
      <Card>
        <CardContent className="py-8 text-center">
          <p className="text-muted-foreground">Thread not found.</p>
          <Link href="/forums"><Button variant="ghost" className="mt-4">Back to Forums</Button></Link>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <Link href="/forums">
        <Button variant="ghost" size="sm" data-testid="button-back-forums">
          <ArrowLeft className="w-4 h-4 mr-1" />
          Back to Forums
        </Button>
      </Link>

      <Card>
        <CardHeader className="pb-2">
          <div className="flex items-start justify-between gap-3">
            <div className="flex-1">
              <div className="flex items-center gap-2 flex-wrap mb-1">
                {thread.isPinned && <Badge variant="outline"><Pin className="w-3 h-3 mr-1" />Pinned</Badge>}
                {thread.isLocked && <Badge variant="outline"><Lock className="w-3 h-3 mr-1" />Locked</Badge>}
              </div>
              <CardTitle className="text-xl" data-testid="text-thread-title">{thread.title}</CardTitle>
              <div className="flex items-center gap-2 text-sm text-muted-foreground mt-1">
                <Link href={`/user/${thread.authorId}`}>
                  <Avatar className="w-6 h-6 cursor-pointer hover:ring-2 hover:ring-primary/50 transition-all" data-testid="avatar-thread-author">
                    <AvatarImage src={thread.authorProfilePicture || undefined} alt={thread.author} />
                    <AvatarFallback className="bg-primary/10 text-primary text-[10px] font-bold">
                      {thread.author.charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                </Link>
                by <Link href={`/user/${thread.authorId}`}><span className="font-medium hover:underline hover:text-primary cursor-pointer" data-testid="link-thread-author">{thread.author}</span></Link> on{" "}
                {formatTimestamp(thread.createdAt)}
              </div>
            </div>
            {isModerator && (
              <div className="flex items-center gap-1">
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => {
                    setEditingThread(true);
                    setEditThreadTitle(thread.title);
                    setEditThreadContent(thread.content);
                  }}
                  data-testid="button-edit-thread"
                >
                  <Pencil className="w-4 h-4 text-muted-foreground" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => deleteThread.mutate()}
                  data-testid="button-delete-thread"
                >
                  <Trash2 className="w-4 h-4 text-destructive" />
                </Button>
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent>
          {editingThread ? (
            <div className="space-y-3">
              <Input
                value={editThreadTitle}
                onChange={(e) => setEditThreadTitle(e.target.value)}
                data-testid="input-edit-thread-title"
              />
              <Textarea
                value={editThreadContent}
                onChange={(e) => setEditThreadContent(e.target.value)}
                rows={4}
                data-testid="input-edit-thread-content"
              />
              <div className="flex items-center gap-2 justify-end">
                <Button variant="ghost" size="sm" onClick={() => setEditingThread(false)} data-testid="button-cancel-edit-thread">
                  Cancel
                </Button>
                <Button
                  size="sm"
                  disabled={!editThreadTitle.trim() || !editThreadContent.trim() || editThread.isPending}
                  onClick={() => editThread.mutate({ title: editThreadTitle.trim(), content: editThreadContent.trim() })}
                  data-testid="button-save-edit-thread"
                >
                  {editThread.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : null}
                  Save
                </Button>
              </div>
            </div>
          ) : (
            <>
              <p className="text-sm whitespace-pre-wrap" data-testid="text-thread-content">{thread.content}</p>
              <AttachmentDisplay attachments={thread.attachments} />
              {thread.poll && thread.poll.options.length > 0 && (
                <div className="mt-3">
                  <h4 className="text-sm font-semibold mb-1">{thread.pollQuestion}</h4>
                  <PollDisplay poll={thread.poll} threadId={thread.id} isLocked={thread.isLocked ?? false} />
                </div>
              )}
            </>
          )}
          <div className="flex items-center gap-2 mt-4">
            <Button
              variant={thread.userReaction === "like" ? "default" : "ghost"}
              size="sm"
              onClick={() => react.mutate({ type: "like", threadId: thread.id })}
              data-testid="button-thread-like"
            >
              <ThumbsUp className="w-3.5 h-3.5 mr-1" />
              {thread.likes}
            </Button>
            <Button
              variant={thread.userReaction === "dislike" ? "default" : "ghost"}
              size="sm"
              onClick={() => react.mutate({ type: "dislike", threadId: thread.id })}
              data-testid="button-thread-dislike"
            >
              <ThumbsDown className="w-3.5 h-3.5 mr-1" />
              {thread.dislikes}
            </Button>
          </div>
        </CardContent>
      </Card>

      <Separator />

      <h3 className="text-lg font-bold" data-testid="text-comments-heading">
        Comments ({comments?.length ?? 0})
      </h3>

      {loadingComments ? (
        <div className="space-y-3">
          {[1, 2].map((i) => (
            <Card key={i}><CardContent className="py-3"><Skeleton className="h-12 w-full" /></CardContent></Card>
          ))}
        </div>
      ) : comments && comments.length > 0 ? (
        <div className="space-y-2">
          {comments.map((c) => (
            <Card key={c.id} data-testid={`comment-${c.id}`}>
              <CardContent className="py-3 px-4">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    <Link href={`/user/${c.authorId}`}>
                      <Avatar className="w-7 h-7 shrink-0 mt-0.5 cursor-pointer hover:ring-2 hover:ring-primary/50 transition-all" data-testid={`avatar-comment-${c.id}`}>
                        <AvatarImage src={c.authorProfilePicture || undefined} alt={c.author} />
                        <AvatarFallback className="bg-primary/10 text-primary text-[10px] font-bold">
                          {c.author.charAt(0).toUpperCase()}
                        </AvatarFallback>
                      </Avatar>
                    </Link>
                    <div className="flex-1 min-w-0">
                      <div className="text-xs text-muted-foreground mb-1">
                        <Link href={`/user/${c.authorId}`}><span className="font-medium hover:underline hover:text-primary cursor-pointer" data-testid={`link-comment-author-${c.id}`}>{c.author}</span></Link> &middot;{" "}
                        {formatTimestamp(c.createdAt)}
                      </div>
                      {editingCommentId === c.id ? (
                        <div className="space-y-2">
                          <Textarea
                            value={editCommentContent}
                            onChange={(e) => setEditCommentContent(e.target.value)}
                            rows={3}
                            data-testid={`input-edit-comment-${c.id}`}
                          />
                          <div className="flex items-center gap-2 justify-end">
                            <Button variant="ghost" size="sm" onClick={() => setEditingCommentId(null)} data-testid={`button-cancel-edit-comment-${c.id}`}>
                              Cancel
                            </Button>
                            <Button
                              size="sm"
                              disabled={!editCommentContent.trim() || editCommentMutation.isPending}
                              onClick={() => editCommentMutation.mutate({ id: c.id, content: editCommentContent.trim() })}
                              data-testid={`button-save-edit-comment-${c.id}`}
                            >
                              {editCommentMutation.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : null}
                              Save
                            </Button>
                          </div>
                        </div>
                      ) : (
                        <>
                          <p className="text-sm whitespace-pre-wrap">{c.content}</p>
                          <AttachmentDisplay attachments={c.attachments} />
                        </>
                      )}
                      <div className="flex items-center gap-2 mt-2">
                        <Button
                          variant={c.userReaction === "like" ? "default" : "ghost"}
                          size="sm"
                          onClick={() => react.mutate({ type: "like", commentId: c.id })}
                          data-testid={`button-comment-like-${c.id}`}
                        >
                          <ThumbsUp className="w-3 h-3 mr-1" />
                          {c.likes}
                        </Button>
                        <Button
                          variant={c.userReaction === "dislike" ? "default" : "ghost"}
                          size="sm"
                          onClick={() => react.mutate({ type: "dislike", commentId: c.id })}
                          data-testid={`button-comment-dislike-${c.id}`}
                        >
                          <ThumbsDown className="w-3 h-3 mr-1" />
                          {c.dislikes}
                        </Button>
                      </div>
                    </div>
                  </div>
                  {isModerator && (
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => {
                          setEditingCommentId(c.id);
                          setEditCommentContent(c.content);
                        }}
                        data-testid={`button-edit-comment-${c.id}`}
                      >
                        <Pencil className="w-3.5 h-3.5 text-muted-foreground" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => deleteComment.mutate(c.id)}
                        data-testid={`button-delete-comment-${c.id}`}
                      >
                        <Trash2 className="w-3.5 h-3.5 text-destructive" />
                      </Button>
                    </div>
                  )}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground text-center py-4">No comments yet.</p>
      )}

      {!thread.isLocked && (
        <Card>
          <CardContent className="pt-4">
            <Textarea
              placeholder="Add a comment..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              rows={3}
              data-testid="input-comment"
            />
            <div className="flex items-center justify-between mt-2">
              <FilePickerButton files={commentFiles} setFiles={setCommentFiles} inputRef={commentFileRef} />
              <Button
                size="sm"
                disabled={!comment.trim() || addComment.isPending}
                onClick={() => addComment.mutate({ content: comment.trim(), files: commentFiles })}
                data-testid="button-submit-comment"
              >
                {addComment.isPending ? <Loader2 className="w-4 h-4 animate-spin mr-1" /> : null}
                Post Comment
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
