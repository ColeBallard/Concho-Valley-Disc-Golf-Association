import { useState, useEffect, useRef } from "react";
import { useAuth } from "@/hooks/use-auth";
import { useMutation } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { useToast } from "@/hooks/use-toast";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { User, Loader2, Camera, X, ExternalLink } from "lucide-react";
import { Link } from "wouter";

export default function ProfilePage() {
  const { user, isAuthenticated } = useAuth();
  const { toast } = useToast();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [isPrivate, setIsPrivate] = useState(false);
  const [emailNotifications, setEmailNotifications] = useState(false);
  const [emailWeeklyUpdates, setEmailWeeklyUpdates] = useState(false);
  const [emailNewAnnouncements, setEmailNewAnnouncements] = useState(false);
  const [emailNewForumThreads, setEmailNewForumThreads] = useState(false);
  const [udiscUsername, setUdiscUsername] = useState("");
  const [pdgaNumber, setPdgaNumber] = useState("");
  const [profilePicture, setProfilePicture] = useState<string | null>(null);
  const [picturePreview, setPicturePreview] = useState<string | null>(null);

  useEffect(() => {
    if (user) {
      setDisplayName(user.displayName || "");
      setEmail(user.email || "");
      setIsPrivate(user.isPrivate || false);
      setEmailNotifications(user.emailNotifications || false);
      setEmailWeeklyUpdates((user as any).emailWeeklyUpdates || false);
      setEmailNewAnnouncements((user as any).emailNewAnnouncements || false);
      setEmailNewForumThreads((user as any).emailNewForumThreads || false);
      setUdiscUsername(user.udiscUsername || "");
      setPdgaNumber((user as any).pdgaNumber || "");
      setProfilePicture(user.profilePicture || null);
      setPicturePreview(user.profilePicture || null);
    }
  }, [user]);

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      toast({
        title: "Invalid file",
        description: "Please select an image file.",
        variant: "destructive",
      });
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      toast({
        title: "File too large",
        description: "Profile picture must be under 2MB.",
        variant: "destructive",
      });
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const result = event.target?.result as string;
      setProfilePicture(result);
      setPicturePreview(result);
    };
    reader.readAsDataURL(file);
  };

  const handleRemovePicture = () => {
    setProfilePicture(null);
    setPicturePreview(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const updateProfile = useMutation({
    mutationFn: async (data: any) => {
      const res = await apiRequest("PATCH", "/api/auth/profile", data);
      return res.json();
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["/api/auth/me"] });
      queryClient.invalidateQueries({ queryKey: ["/api/forums"] });
      queryClient.invalidateQueries({ queryKey: ["/api/forums/recent"] });
      toast({ title: "Profile updated!" });
    },
    onError: (err: Error) => {
      toast({
        title: "Error",
        description: err.message,
        variant: "destructive",
      });
    },
  });

  if (!isAuthenticated) {
    return (
      <Card>
        <CardContent className="py-12 text-center">
          <User className="w-12 h-12 mx-auto text-muted-foreground mb-4" />
          <p className="text-muted-foreground mb-4">
            You must be logged in to view your profile.
          </p>
          <Link href="/login">
            <Button>Log In</Button>
          </Link>
        </CardContent>
      </Card>
    );
  }

  const initials = (user?.displayName || user?.username || "?")
    .split(" ")
    .map((w) => w[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);

  return (
    <div className="max-w-xl mx-auto space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <User className="w-7 h-7 text-primary" />
          <h1 className="text-2xl font-bold" data-testid="text-profile-title">
            My Profile
          </h1>
        </div>
        <Link href={`/user/${user?.id}`}>
          <Button
            variant="outline"
            size="sm"
            data-testid="link-view-public-profile"
          >
            <ExternalLink className="w-4 h-4 mr-2" />
            View Public Profile
          </Button>
        </Link>
      </div>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Profile Picture</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center gap-6">
            <div className="relative group">
              <Avatar className="w-24 h-24" data-testid="img-profile-picture">
                <AvatarImage
                  src={picturePreview || undefined}
                  alt="Profile picture"
                />
                <AvatarFallback className="bg-primary/10 text-primary text-2xl font-bold">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="absolute inset-0 flex items-center justify-center bg-black/50 rounded-full opacity-0 group-hover:opacity-100 transition-opacity cursor-pointer"
                data-testid="button-change-picture"
              >
                <Camera className="w-6 h-6 text-white" />
              </button>
            </div>
            <div className="space-y-2">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileSelect}
                className="hidden"
                data-testid="input-profile-picture"
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                data-testid="button-upload-picture"
              >
                <Camera className="w-4 h-4 mr-2" />
                Upload Photo
              </Button>
              {picturePreview && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={handleRemovePicture}
                  className="text-destructive hover:text-destructive"
                  data-testid="button-remove-picture"
                >
                  <X className="w-4 h-4 mr-2" />
                  Remove
                </Button>
              )}
              <p className="text-xs text-muted-foreground">
                Max 2MB. JPG, PNG, or GIF.
              </p>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">Account Info</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-2">
            <Label>Username</Label>
            <Input
              value={user?.username || ""}
              disabled
              data-testid="input-profile-username"
            />
            <p className="text-xs text-muted-foreground">
              Username cannot be changed.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="displayName">Display Name</Label>
            <Input
              id="displayName"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              placeholder="How others see you"
              data-testid="input-profile-displayname"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="email">Email (hidden from other users)</Label>
            <Input
              id="email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="your@email.com"
              data-testid="input-profile-email"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="udiscUsername">UDisc Username</Label>
            <Input
              id="udiscUsername"
              value={udiscUsername}
              onChange={(e) => setUdiscUsername(e.target.value)}
              placeholder="Your UDisc username"
              data-testid="input-profile-udisc"
            />
            <p className="text-xs text-muted-foreground">
              Connect your UDisc account to enable automatic stat tracking.
            </p>
          </div>

          <div className="space-y-2">
            <Label htmlFor="pdgaNumber">PDGA Number</Label>
            <Input
              id="pdgaNumber"
              value={pdgaNumber}
              onChange={(e) => setPdgaNumber(e.target.value.replace(/\D/g, ""))}
              placeholder="e.g. 75412"
              data-testid="input-profile-pdga"
            />
            <p className="text-xs text-muted-foreground">
              Your PDGA membership number. Your current rating will be fetched
              automatically from the PDGA website when you save.
            </p>
          </div>

          <div className="space-y-3 pt-2">
            <div className="flex items-center space-x-2">
              <Checkbox
                id="isPrivate"
                checked={isPrivate}
                onCheckedChange={(checked) => setIsPrivate(checked === true)}
                data-testid="checkbox-private"
              />
              <Label htmlFor="isPrivate" className="text-sm">
                Make profile private
              </Label>
            </div>

            <div className="flex items-center space-x-2">
              <Checkbox
                id="emailNotifications"
                checked={emailNotifications}
                onCheckedChange={(checked) =>
                  setEmailNotifications(checked === true)
                }
                data-testid="checkbox-email-notifications"
              />
              <Label htmlFor="emailNotifications" className="text-sm">
                Email me 24 hours before league events
              </Label>
            </div>

            <div className="flex items-center space-x-2">
              <Checkbox
                id="emailWeeklyUpdates"
                checked={emailWeeklyUpdates}
                onCheckedChange={(checked) =>
                  setEmailWeeklyUpdates(checked === true)
                }
                data-testid="checkbox-email-weekly-updates"
              />
              <Label htmlFor="emailWeeklyUpdates" className="text-sm">
                Email me weekly event and announcement updates
              </Label>
            </div>

            <div className="flex items-center space-x-2">
              <Checkbox
                id="emailNewAnnouncements"
                checked={emailNewAnnouncements}
                onCheckedChange={(checked) =>
                  setEmailNewAnnouncements(checked === true)
                }
                data-testid="checkbox-email-new-announcements"
              />
              <Label htmlFor="emailNewAnnouncements" className="text-sm">
                Email me new announcement posts
              </Label>
            </div>

            <div className="flex items-center space-x-2">
              <Checkbox
                id="emailNewForumThreads"
                checked={emailNewForumThreads}
                onCheckedChange={(checked) =>
                  setEmailNewForumThreads(checked === true)
                }
                data-testid="checkbox-email-new-forum-threads"
              />
              <Label htmlFor="emailNewForumThreads" className="text-sm">
                Email me when there's a new forum thread created
              </Label>
            </div>
          </div>

          <Button
            onClick={() =>
              updateProfile.mutate({
                displayName: displayName || undefined,
                email: email || "",
                isPrivate,
                emailNotifications,
                emailWeeklyUpdates,
                emailNewAnnouncements,
                emailNewForumThreads,
                udiscUsername: udiscUsername || undefined,
                pdgaNumber: pdgaNumber || null,
                profilePicture,
              })
            }
            disabled={updateProfile.isPending}
            className="w-full"
            data-testid="button-save-profile"
          >
            {updateProfile.isPending ? (
              <Loader2 className="w-4 h-4 animate-spin mr-2" />
            ) : null}
            Save Changes
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
