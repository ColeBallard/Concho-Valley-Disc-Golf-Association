import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  CheckCircle,
  Heart,
  Shirt,
  Users,
  X,
  Plus,
  Search,
  Loader2,
  UserPlus,
  CreditCard,
  MapPin,
} from "lucide-react";
import {
  insertMembershipApplicationSchema,
  type InsertMembershipApplication,
  type ShirtInventoryItem,
} from "@shared/schema";
import { apiRequest } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";

const CURRENT_YEAR = new Date().getFullYear();
const STORAGE_KEY = "cvdga_membership_year";

function ZeffyEmbed() {
  useEffect(() => {
    const existing = document.querySelector('script[src="https://www.zeffy.com/embed/v2/zeffy-embed.js"]');
    if (existing) existing.remove();
    const script = document.createElement("script");
    script.src = "https://www.zeffy.com/embed/v2/zeffy-embed.js";
    script.onerror = () => {
      document.querySelectorAll("[data-zeffy-embed-fallback]").forEach((el) => {
        (el as HTMLElement).style.display = "block";
        el.querySelectorAll("iframe[data-zeffy-embed-src]").forEach((f) => {
          (f as HTMLIFrameElement).src = f.getAttribute("data-zeffy-embed-src") || "";
        });
      });
    };
    document.body.appendChild(script);
    return () => {
      const s = document.querySelector('script[src="https://www.zeffy.com/embed/v2/zeffy-embed.js"]');
      if (s) s.remove();
    };
  }, []);

  return (
    <div>
      <div data-zeffy-embed="" data-form-url="/embed/ticketing/2026-cvdga-memberships" />
      <div data-zeffy-embed-fallback="" style={{ display: "none" }}>
        <div style={{ position: "relative", overflow: "hidden", height: "450px", width: "100%", paddingTop: "450px" }}>
          <iframe
            title="Donation form powered by Zeffy"
            style={{ position: "absolute", border: 0, top: 0, left: 0, bottom: 0, right: 0, width: "100%", height: "100%" }}
            data-zeffy-embed-src="https://www.zeffy.com/embed/ticketing/2026-cvdga-memberships"
            allow="payment"
          />
        </div>
      </div>
    </div>
  );
}

const SHIRT_SIZES = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL"];
const SHIRT_MATERIALS = ["Dryfit", "Tri-blend", "Ringspun cotton/poly"];

function calcFamilyPrice(memberCount: number): number {
  if (memberCount <= 0) return 10;
  if (memberCount === 1) return 15;
  return 15 + (memberCount - 1) * 5;
}

type FamilyMember = {
  id: number;
  username: string;
  displayName: string | null;
  shirtSize: string;
  shirtMaterial: string;
};

type NewFamilyMemberForm = {
  username: string;
  email: string;
  shirtSize: string;
  shirtMaterial: string;
};

type MemberStatus = "new_submission" | "already_member" | null;

export default function MembershipPage() {
  const { toast } = useToast();

  const [memberStatus, setMemberStatus] = useState<MemberStatus>(() => {
    try {
      const stored = parseInt(localStorage.getItem(STORAGE_KEY) || "0");
      return stored === CURRENT_YEAR ? "already_member" : null;
    } catch {
      return null;
    }
  });

  const { data: serverStatus, isLoading: statusLoading } = useQuery<{ hasMembership: boolean }>({
    queryKey: ["/api/membership/status"],
  });

  useEffect(() => {
    if (statusLoading) return;
    if (serverStatus?.hasMembership) {
      setMemberStatus("already_member");
      try { localStorage.setItem(STORAGE_KEY, String(CURRENT_YEAR)); } catch {}
    } else if (serverStatus && !serverStatus.hasMembership && memberStatus === "already_member") {
      setMemberStatus(null);
      try { localStorage.removeItem(STORAGE_KEY); } catch {}
    }
  }, [serverStatus, statusLoading]);

  const { data: inventory = [] } = useQuery<ShirtInventoryItem[]>({
    queryKey: ["/api/shirt-inventory/available"],
  });

  const { data: clubInfo } = useQuery<{ membershipShirtUrl?: string | null }>({
    queryKey: ["/api/club/info"],
  });

  const [membershipType, setMembershipType] = useState<"single" | "family">("single");
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<"in_person" | "electronic">("in_person");
  const [submittedPaymentMethod, setSubmittedPaymentMethod] = useState<"in_person" | "electronic">("in_person");

  const [familySearch, setFamilySearch] = useState("");
  const [familySearchResult, setFamilySearchResult] = useState<{
    found: boolean;
    user?: FamilyMember;
    hasMembership?: boolean;
    searched?: boolean;
  }>({ found: false });
  const [searchLoading, setSearchLoading] = useState(false);

  const [addMode, setAddMode] = useState<"search" | "create">("search");
  const [newMemberForm, setNewMemberForm] = useState<NewFamilyMemberForm>({
    username: "",
    email: "",
    shirtSize: "",
    shirtMaterial: "",
  });
  const [createLoading, setCreateLoading] = useState(false);

  function getRemainingInventory(excludeSize?: string, excludeMaterial?: string): Map<string, number> {
    const remaining = new Map<string, number>();
    for (const item of inventory) {
      remaining.set(`${item.size}|${item.material}`, item.quantity);
    }
    const deduct = (size: string, material: string) => {
      if (!size || !material) return;
      const key = `${size}|${material}`;
      remaining.set(key, (remaining.get(key) ?? 0) - 1);
    };
    deduct(selectedSize, primaryMaterial);
    for (const m of familyMembers) deduct(m.shirtSize, m.shirtMaterial);
    deduct(newMemberForm.shirtSize, newMemberForm.shirtMaterial);
    if (excludeSize && excludeMaterial) {
      const key = `${excludeSize}|${excludeMaterial}`;
      remaining.set(key, (remaining.get(key) ?? 0) + 1);
    }
    return remaining;
  }

  function getAvailableSizesFor(excludeSize?: string, excludeMaterial?: string): string[] {
    if (inventory.length === 0) return SHIRT_SIZES;
    const remaining = getRemainingInventory(excludeSize, excludeMaterial);
    return SHIRT_SIZES.filter(s =>
      inventory.some(i => i.size === s && (remaining.get(`${i.size}|${i.material}`) ?? 0) > 0)
    );
  }

  function getAvailableMaterialsFor(size: string, excludeSize?: string, excludeMaterial?: string): string[] {
    if (inventory.length === 0) return SHIRT_MATERIALS;
    const remaining = getRemainingInventory(excludeSize, excludeMaterial);
    return SHIRT_MATERIALS.filter(m => {
      const item = inventory.find(i => i.size === size && i.material === m);
      return item && (remaining.get(`${item.size}|${item.material}`) ?? 0) > 0;
    });
  }

  const form = useForm<InsertMembershipApplication>({
    resolver: zodResolver(insertMembershipApplicationSchema),
    defaultValues: {
      fullName: "",
      email: "",
      phone: "",
      mailingAddress: "",
      shirtSize: "",
      shirtMaterial: "",
      membershipType: "single",
      clubGoal: "",
      wantsQuarterlyReport: false,
      wantsVolunteer: false,
      familyMemberIds: [],
    },
  });

  const selectedSize = form.watch("shirtSize");
  const primaryMaterial = form.watch("shirtMaterial");

  useEffect(() => {
    if (selectedSize) {
      const mats = getAvailableMaterialsFor(selectedSize, selectedSize, primaryMaterial);
      const currentMaterial = form.getValues("shirtMaterial");
      if (currentMaterial && !mats.includes(currentMaterial)) {
        form.setValue("shirtMaterial", "");
      }
    }
  }, [selectedSize]);

  const mutation = useMutation({
    mutationFn: async (data: InsertMembershipApplication) => {
      return apiRequest("POST", "/api/membership", {
        ...data,
        membershipType,
        paymentMethod,
        familyMemberIds: familyMembers.map((m) => m.id),
        familyMemberShirtSizes: familyMembers.map((m) => m.shirtSize),
        familyMemberShirtMaterials: familyMembers.map((m) => m.shirtMaterial),
      });
    },
    onSuccess: () => {
      try {
        localStorage.setItem(STORAGE_KEY, String(CURRENT_YEAR));
      } catch {}
      setSubmittedPaymentMethod(paymentMethod);
      setMemberStatus("new_submission");
      import("@/lib/queryClient").then(({ queryClient }) => {
        queryClient.invalidateQueries({ queryKey: ["/api/membership/status"] });
      });
    },
    onError: () => {
      toast({
        title: "Submission failed",
        description: "Something went wrong. Please try again or email us directly.",
        variant: "destructive",
      });
    },
  });

  async function searchFamilyMember() {
    const username = familySearch.trim();
    if (!username) return;
    setSearchLoading(true);
    setFamilySearchResult({ found: false });
    try {
      const res = await fetch(`/api/users/search?username=${encodeURIComponent(username)}`, { credentials: "include" });
      const data = await res.json();
      setFamilySearchResult({ ...data, searched: true });
    } catch {
      setFamilySearchResult({ found: false, searched: true });
    } finally {
      setSearchLoading(false);
    }
  }

  async function createFamilyMember() {
    const { username, email, shirtSize, shirtMaterial } = newMemberForm;
    if (!username || !email || !shirtSize || !shirtMaterial) {
      toast({ title: "All fields are required", variant: "destructive" });
      return;
    }
    setCreateLoading(true);
    try {
      const res = await fetch("/api/membership/create-family-member", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ username, email }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast({ title: data.message || "Failed to create account", variant: "destructive" });
        return;
      }
      if (familyMembers.some((m) => m.id === data.id)) return;
      setFamilyMembers((prev) => [
        ...prev,
        { id: data.id, username: data.username, displayName: data.displayName, shirtSize, shirtMaterial },
      ]);
      setNewMemberForm({ username: "", email: "", shirtSize: "", shirtMaterial: "" });
      toast({ title: `Account created for @${data.username} — a setup email has been sent` });
    } catch {
      toast({ title: "Failed to create account", variant: "destructive" });
    } finally {
      setCreateLoading(false);
    }
  }

  function addFamilyMember(user: FamilyMember) {
    if (familyMembers.some((m) => m.id === user.id)) return;
    setFamilyMembers((prev) => [...prev, { ...user, shirtSize: "", shirtMaterial: "" }]);
    setFamilySearch("");
    setFamilySearchResult({ found: false });
  }

  function removeFamilyMember(id: number) {
    setFamilyMembers((prev) => prev.filter((m) => m.id !== id));
  }

  function updateFamilyMember(id: number, field: "shirtSize" | "shirtMaterial", value: string) {
    setFamilyMembers((prev) =>
      prev.map((m) => {
        if (m.id !== id) return m;
        const updated = { ...m, [field]: value };
        if (field === "shirtSize") updated.shirtMaterial = "";
        return updated;
      })
    );
  }

  const familyPrice = calcFamilyPrice(familyMembers.length);

  if (memberStatus === "already_member") {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold" data-testid="text-membership-title">
          Membership Application
        </h1>
        <Card>
          <CardContent className="py-16 flex flex-col items-center gap-4 text-center">
            <Heart className="w-16 h-16 text-primary" data-testid="icon-already-member" />
            <h2 className="text-xl font-bold" data-testid="text-already-member-heading">
              Thanks for being a member!
            </h2>
            <p className="text-muted-foreground max-w-md" data-testid="text-already-member-message">
              You're already signed up for {CURRENT_YEAR} CVDGA membership. We appreciate your support — see you on the course!
            </p>
          </CardContent>
        </Card>
      </div>
    );
  }

  if (memberStatus === "new_submission") {
    return (
      <div className="space-y-6">
        <h1 className="text-2xl font-bold" data-testid="text-membership-title">
          Membership Application
        </h1>
        <Card>
          <CardContent className="py-16 flex flex-col items-center gap-4 text-center">
            <CheckCircle className="w-16 h-16 text-primary" data-testid="icon-success" />
            <h2 className="text-xl font-bold" data-testid="text-success-heading">
              Application Received!
            </h2>
            {submittedPaymentMethod === "electronic" ? (
              <p className="text-muted-foreground max-w-md" data-testid="text-success-message">
                Thanks for joining CVDGA! Your application has been recorded. If you completed payment via Zeffy, you're all set — a club officer will have your membership goodies ready at the next event. If you have any questions, email us at cvdga@protonmail.com. Welcome to the CVDGA!
              </p>
            ) : (
              <p className="text-muted-foreground max-w-md" data-testid="text-success-message">
                Thanks for joining CVDGA! Find an officer at a local upcoming event to pay membership dues and receive your membership goodies. If you have any questions, feel free to email us at cvdga@protonmail.com. Welcome to the CVDGA!
              </p>
            )}
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <h1 className="text-2xl font-bold" data-testid="text-membership-title">
        Membership Application
      </h1>

      <Card className="border-primary/30 bg-primary/5">
        <CardHeader className="pb-2">
          <CardTitle className="text-lg text-primary">What You Get With Membership</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid sm:grid-cols-3 gap-4">
            <div className="flex items-start gap-3">
              {clubInfo?.membershipShirtUrl ? (
                <img
                  src={clubInfo.membershipShirtUrl}
                  alt={`${CURRENT_YEAR} CVDGA membership shirt`}
                  className="flex-shrink-0 w-16 h-16 object-cover rounded-md border border-border"
                />
              ) : (
                <div className="flex-shrink-0 w-10 h-10 rounded-md bg-primary/10 flex items-center justify-center">
                  <Shirt className="w-5 h-5 text-primary" />
                </div>
              )}
              <div>
                <div className="font-semibold text-sm">CVDGA T-Shirt</div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  A free {CURRENT_YEAR} CVDGA shirt in your choice of size and material.
                </div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div>
                <div className="font-semibold text-sm">A Disc</div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  A premium plastic disc from MVP.
                </div>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div>
                <div className="font-semibold text-sm">Free Mini Round Entry</div>
                <div className="text-xs text-muted-foreground mt-0.5">
                  One voucher for free entry into a Wednesday CVDGA Mini round.
                </div>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg">Membership Type</CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="grid sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setMembershipType("single")}
              data-testid="button-type-single"
              className={`rounded-md border-2 p-4 text-left transition-colors ${
                membershipType === "single"
                  ? "border-primary bg-primary/5"
                  : "border-border hover:border-primary/50"
              }`}
            >
              <div className="font-bold text-lg">$10</div>
              <div className="font-semibold">Individual Membership</div>
              <div className="text-sm text-muted-foreground mt-1">For a single member.</div>
            </button>
            <button
              type="button"
              onClick={() => setMembershipType("family")}
              data-testid="button-type-family"
              className={`rounded-md border-2 p-4 text-left transition-colors ${
                membershipType === "family"
                  ? "border-primary bg-primary/5"
                  : "border-border hover:border-primary/50"
              }`}
            >
              <div className="font-bold text-lg">
                {membershipType === "family" ? `$${familyPrice}` : "$15+"}
              </div>
              <div className="font-semibold">Family Membership</div>
              <div className="text-sm text-muted-foreground mt-1">
                $15 for you + 1 family member, then $5 per additional member. Each gets their own shirt, disc, and voucher.
              </div>
            </button>
          </div>
          {membershipType === "family" && familyMembers.length > 0 && (
            <div className="text-sm text-muted-foreground px-1">
              Your total:{" "}
              <span className="font-semibold text-foreground">
                ${familyPrice} ({1 + familyMembers.length} people)
              </span>
            </div>
          )}
        </CardContent>
      </Card>

      {membershipType === "family" && (
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-lg">
              <Users className="w-5 h-5 text-primary" />
              Family Members
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm text-muted-foreground">
              Family memberships are for <strong>immediate family only</strong> — blood relatives or family by law (spouse, siblings, children, parents, etc.).
            </p>

            {familyMembers.length > 0 && (
              <div className="space-y-2" data-testid="list-family-members">
                {familyMembers.map((m) => {
                  const mMaterials = getAvailableMaterialsFor(m.shirtSize, m.shirtSize, m.shirtMaterial);
                  return (
                    <div
                      key={m.id}
                      className="flex flex-wrap items-center gap-2 p-2 rounded-md border bg-muted/30"
                      data-testid={`row-family-member-${m.id}`}
                    >
                      <div className="flex-1 min-w-[120px]">
                        <span className="text-sm font-medium">{m.displayName || m.username}</span>
                        <span className="text-xs text-muted-foreground ml-1">@{m.username}</span>
                      </div>
                      <Select value={m.shirtSize} onValueChange={(val) => updateFamilyMember(m.id, "shirtSize", val)}>
                        <SelectTrigger className="w-24 h-8 text-xs" data-testid={`select-family-size-${m.id}`}>
                          <SelectValue placeholder="Size" />
                        </SelectTrigger>
                        <SelectContent>
                          {getAvailableSizesFor(m.shirtSize, m.shirtMaterial).map((s) => (
                            <SelectItem key={s} value={s} className="text-xs">{s}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <Select
                        value={m.shirtMaterial}
                        onValueChange={(val) => updateFamilyMember(m.id, "shirtMaterial", val)}
                        disabled={!m.shirtSize}
                      >
                        <SelectTrigger className="w-36 h-8 text-xs" data-testid={`select-family-material-${m.id}`}>
                          <SelectValue placeholder="Material" />
                        </SelectTrigger>
                        <SelectContent>
                          {mMaterials.map((mat) => (
                            <SelectItem key={mat} value={mat} className="text-xs">{mat}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <button
                        type="button"
                        onClick={() => removeFamilyMember(m.id)}
                        className="text-muted-foreground hover:text-destructive flex-shrink-0"
                        data-testid={`button-remove-family-${m.id}`}
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="flex gap-2 border-b pb-2">
              <button
                type="button"
                onClick={() => setAddMode("search")}
                className={`text-sm px-3 py-1 rounded-md transition-colors ${addMode === "search" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                data-testid="button-mode-search"
              >
                <Search className="w-3 h-3 inline mr-1" />
                Find existing user
              </button>
              <button
                type="button"
                onClick={() => setAddMode("create")}
                className={`text-sm px-3 py-1 rounded-md transition-colors ${addMode === "create" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                data-testid="button-mode-create"
              >
                <UserPlus className="w-3 h-3 inline mr-1" />
                Create new account
              </button>
            </div>

            {addMode === "search" && (
              <div className="space-y-2">
                <div className="flex gap-2">
                  <Input
                    placeholder="Enter site username..."
                    value={familySearch}
                    onChange={(e) => { setFamilySearch(e.target.value); setFamilySearchResult({ found: false }); }}
                    onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), searchFamilyMember())}
                    data-testid="input-family-search"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={searchFamilyMember}
                    disabled={searchLoading || !familySearch.trim()}
                    data-testid="button-family-search"
                  >
                    {searchLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                  </Button>
                </div>
                {familySearchResult.searched && (
                  <div className="text-sm" data-testid="family-search-result">
                    {!familySearchResult.found ? (
                      <p className="text-destructive">No user found with that username.</p>
                    ) : familySearchResult.hasMembership ? (
                      <p className="text-destructive">
                        <strong>@{familySearchResult.user?.username}</strong> already has a {CURRENT_YEAR} membership.
                      </p>
                    ) : familyMembers.some((m) => m.id === familySearchResult.user?.id) ? (
                      <p className="text-muted-foreground">
                        <strong>@{familySearchResult.user?.username}</strong> is already on your list.
                      </p>
                    ) : (
                      <div className="flex items-center gap-3 p-2 rounded-md border bg-muted/30">
                        <span>
                          <strong>{familySearchResult.user?.displayName || familySearchResult.user?.username}</strong>{" "}
                          (@{familySearchResult.user?.username})
                        </span>
                        <Button
                          type="button"
                          size="sm"
                          onClick={() => addFamilyMember(familySearchResult.user!)}
                          data-testid="button-add-family-member"
                        >
                          <Plus className="w-3 h-3 mr-1" />
                          Add
                        </Button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {addMode === "create" && (
              <div className="space-y-3 rounded-md border p-3 bg-muted/20">
                <p className="text-xs text-muted-foreground">
                  Create a CVDGA account for a family member. They'll receive an email to set their password and activate the account.
                </p>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium">Username *</label>
                    <Input
                      placeholder="jane_smith"
                      value={newMemberForm.username}
                      onChange={(e) => setNewMemberForm((p) => ({ ...p, username: e.target.value }))}
                      data-testid="input-new-family-username"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium">Email *</label>
                    <Input
                      type="email"
                      placeholder="jane@example.com"
                      value={newMemberForm.email}
                      onChange={(e) => setNewMemberForm((p) => ({ ...p, email: e.target.value }))}
                      data-testid="input-new-family-email"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium">Shirt Size *</label>
                    <Select
                      value={newMemberForm.shirtSize}
                      onValueChange={(val) => setNewMemberForm((p) => ({ ...p, shirtSize: val, shirtMaterial: "" }))}
                    >
                      <SelectTrigger data-testid="select-new-family-size">
                        <SelectValue placeholder="Select size..." />
                      </SelectTrigger>
                      <SelectContent>
                        {getAvailableSizesFor(newMemberForm.shirtSize, newMemberForm.shirtMaterial).map((s) => (
                          <SelectItem key={s} value={s}>{s}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium">Shirt Material *</label>
                    <Select
                      value={newMemberForm.shirtMaterial}
                      onValueChange={(val) => setNewMemberForm((p) => ({ ...p, shirtMaterial: val }))}
                      disabled={!newMemberForm.shirtSize}
                    >
                      <SelectTrigger data-testid="select-new-family-material">
                        <SelectValue placeholder="Select material..." />
                      </SelectTrigger>
                      <SelectContent>
                        {getAvailableMaterialsFor(newMemberForm.shirtSize, newMemberForm.shirtSize, newMemberForm.shirtMaterial).map((mat) => (
                          <SelectItem key={mat} value={mat}>{mat}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <Button
                  type="button"
                  size="sm"
                  onClick={createFamilyMember}
                  disabled={createLoading || !newMemberForm.username || !newMemberForm.email || !newMemberForm.shirtSize || !newMemberForm.shirtMaterial}
                  data-testid="button-create-family-member"
                >
                  {createLoading ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <UserPlus className="w-3 h-3 mr-1" />}
                  Create &amp; Add
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg">Your Information</CardTitle>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit((data) => mutation.mutate(data))}
              className="space-y-4"
              data-testid="form-membership"
            >
              <div className="grid sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="fullName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Full Name *</FormLabel>
                      <FormControl>
                        <Input placeholder="Jane Smith" data-testid="input-full-name" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Email Address *</FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="jane@example.com" data-testid="input-email" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Phone Number <span className="text-muted-foreground">(optional)</span></FormLabel>
                      <FormControl>
                        <Input placeholder="(325) 555-0100" data-testid="input-phone" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="mailingAddress"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Mailing Address <span className="text-muted-foreground">(optional)</span></FormLabel>
                      <FormControl>
                        <Input placeholder="123 Main St, San Angelo, TX 76901" data-testid="input-mailing-address" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <div className="grid sm:grid-cols-2 gap-4">
                <FormField
                  control={form.control}
                  name="shirtSize"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Shirt Size *</FormLabel>
                      <Select onValueChange={field.onChange} value={field.value}>
                        <FormControl>
                          <SelectTrigger data-testid="select-shirt-size">
                            <SelectValue placeholder="Select a size..." />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {getAvailableSizesFor(selectedSize, primaryMaterial).map((size) => (
                            <SelectItem key={size} value={size}>{size}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="shirtMaterial"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Shirt Material *</FormLabel>
                      <Select
                        onValueChange={field.onChange}
                        value={field.value}
                        disabled={!selectedSize}
                      >
                        <FormControl>
                          <SelectTrigger data-testid="select-shirt-material">
                            <SelectValue placeholder={selectedSize ? "Select material..." : "Select size first"} />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {getAvailableMaterialsFor(selectedSize, selectedSize, primaryMaterial).map((mat) => (
                            <SelectItem key={mat} value={mat}>{mat}</SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="wantsQuarterlyReport"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Would you like to receive the quarterly report via email?</FormLabel>
                    <FormControl>
                      <RadioGroup
                        value={field.value ? "yes" : "no"}
                        onValueChange={(val) => field.onChange(val === "yes")}
                        className="flex gap-6 mt-1"
                        data-testid="radio-quarterly-report"
                      >
                        <div className="flex items-center gap-2">
                          <RadioGroupItem value="yes" id="qr-yes" data-testid="radio-quarterly-report-yes" />
                          <label htmlFor="qr-yes" className="text-sm cursor-pointer">Yes</label>
                        </div>
                        <div className="flex items-center gap-2">
                          <RadioGroupItem value="no" id="qr-no" data-testid="radio-quarterly-report-no" />
                          <label htmlFor="qr-no" className="text-sm cursor-pointer">No</label>
                        </div>
                      </RadioGroup>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="wantsVolunteer"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Would you like to volunteer for work days at our courses?</FormLabel>
                    <FormControl>
                      <RadioGroup
                        value={field.value ? "yes" : "no"}
                        onValueChange={(val) => field.onChange(val === "yes")}
                        className="flex gap-6 mt-1"
                        data-testid="radio-volunteer"
                      >
                        <div className="flex items-center gap-2">
                          <RadioGroupItem value="yes" id="vol-yes" data-testid="radio-volunteer-yes" />
                          <label htmlFor="vol-yes" className="text-sm cursor-pointer">Yes</label>
                        </div>
                        <div className="flex items-center gap-2">
                          <RadioGroupItem value="no" id="vol-no" data-testid="radio-volunteer-no" />
                          <label htmlFor="vol-no" className="text-sm cursor-pointer">No</label>
                        </div>
                      </RadioGroup>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <FormField
                control={form.control}
                name="clubGoal"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>
                      What would you like the club to accomplish this year?{" "}
                      <span className="text-muted-foreground">(optional)</span>
                    </FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="New courses, more events, junior programs..."
                        rows={3}
                        data-testid="textarea-club-goal"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="rounded-md border border-border bg-muted/30 p-4 space-y-3">
                <p className="text-sm font-medium">Payment Method</p>
                <div className="grid sm:grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("in_person")}
                    data-testid="button-pay-in-person"
                    className={`rounded-md border-2 p-3 text-left transition-colors ${
                      paymentMethod === "in_person"
                        ? "border-primary bg-primary/5"
                        : "border-border hover:border-primary/50"
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <MapPin className="w-4 h-4 text-primary" />
                      <span className="font-semibold text-sm">Pay In Person</span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      A club officer will collect your dues (
                      {membershipType === "family" ? `$${familyPrice} family` : "$10 individual"}
                      ) at the next available event or league night.
                    </p>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPaymentMethod("electronic")}
                    data-testid="button-pay-electronic"
                    className={`rounded-md border-2 p-3 text-left transition-colors ${
                      paymentMethod === "electronic"
                        ? "border-primary bg-primary/5"
                        : "border-border hover:border-primary/50"
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-1">
                      <CreditCard className="w-4 h-4 text-primary" />
                      <span className="font-semibold text-sm">Pay Electronically</span>
                    </div>
                    <p className="text-xs text-muted-foreground">
                      Pay now online via Zeffy. A secure payment form will appear below.
                    </p>
                  </button>
                </div>
                {paymentMethod === "electronic" && (
                  <div className="mt-2" data-testid="zeffy-embed-container">
                    <ZeffyEmbed />
                  </div>
                )}
              </div>

              <Button
                type="submit"
                className="w-full sm:w-auto"
                disabled={mutation.isPending}
                data-testid="button-submit-membership"
              >
                {mutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Submitting...
                  </>
                ) : (
                  "Submit Application"
                )}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
