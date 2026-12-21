import { useState, useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useLocation } from "wouter";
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
  Users,
  X,
  Plus,
  Search,
  Loader2,
  UserPlus,
  ArrowLeft,
  ShieldCheck,
} from "lucide-react";
import {
  insertMembershipApplicationSchema,
  type InsertMembershipApplication,
  type ShirtInventoryItem,
} from "@shared/schema";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import { useAuth } from "@/hooks/use-auth";
import { Link } from "wouter";

const CURRENT_YEAR = new Date().getFullYear();
const SHIRT_SIZES = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL"];
const SHIRT_MATERIALS = ["Dryfit", "Tri-blend", "Ringspun cotton/poly"];

function calcFamilyPrice(memberCount: number): number {
  if (memberCount <= 0) return 10;
  if (memberCount === 1) return 15;
  return 15 + (memberCount - 1) * 5;
}

type SelectedPrimaryUser = {
  id: number;
  username: string;
  displayName: string | null;
  email?: string;
  isNew?: boolean;
};

type FamilyMember = {
  id: number;
  username: string;
  displayName: string | null;
  shirtSize: string;
  shirtMaterial: string;
};

export default function AdminEnrollPage() {
  const { toast } = useToast();
  const { user } = useAuth();
  const [, navigate] = useLocation();

  const [submitted, setSubmitted] = useState(false);
  const [enrolledName, setEnrolledName] = useState("");

  const { data: inventory = [] } = useQuery<ShirtInventoryItem[]>({
    queryKey: ["/api/shirt-inventory/available"],
  });

  const [membershipType, setMembershipType] = useState<"single" | "family">("single");
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([]);

  const [primaryMode, setPrimaryMode] = useState<"search" | "create">("search");
  const [primarySearch, setPrimarySearch] = useState("");
  const [primarySearchResult, setPrimarySearchResult] = useState<{
    found: boolean;
    user?: SelectedPrimaryUser;
    hasMembership?: boolean;
    searched?: boolean;
  }>({ found: false });
  const [primarySearchLoading, setPrimarySearchLoading] = useState(false);
  const [primaryUser, setPrimaryUser] = useState<SelectedPrimaryUser | null>(null);

  const [newPrimaryForm, setNewPrimaryForm] = useState({ username: "", email: "" });
  const [createPrimaryLoading, setCreatePrimaryLoading] = useState(false);

  const [familySearch, setFamilySearch] = useState("");
  const [familySearchResult, setFamilySearchResult] = useState<{
    found: boolean;
    user?: FamilyMember;
    hasMembership?: boolean;
    searched?: boolean;
  }>({ found: false });
  const [familySearchLoading, setFamilySearchLoading] = useState(false);
  const [familyAddMode, setFamilyAddMode] = useState<"search" | "create">("search");
  const [newFamilyForm, setNewFamilyForm] = useState({ username: "", email: "", shirtSize: "", shirtMaterial: "" });
  const [createFamilyLoading, setCreateFamilyLoading] = useState(false);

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
    if (primaryUser?.email) {
      form.setValue("email", primaryUser.email);
    }
  }, [primaryUser]);

  useEffect(() => {
    if (selectedSize) {
      const mats = getAvailableMaterialsFor(selectedSize, selectedSize, primaryMaterial);
      const currentMaterial = form.getValues("shirtMaterial");
      if (currentMaterial && !mats.includes(currentMaterial)) {
        form.setValue("shirtMaterial", "");
      }
    }
  }, [selectedSize]);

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
    deduct(newFamilyForm.shirtSize, newFamilyForm.shirtMaterial);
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

  async function searchPrimaryUser() {
    const username = primarySearch.trim();
    if (!username) return;
    setPrimarySearchLoading(true);
    setPrimarySearchResult({ found: false });
    try {
      const res = await fetch(`/api/users/search?username=${encodeURIComponent(username)}`, { credentials: "include" });
      const data = await res.json();
      setPrimarySearchResult({ ...data, searched: true });
    } catch {
      setPrimarySearchResult({ found: false, searched: true });
    } finally {
      setPrimarySearchLoading(false);
    }
  }

  async function createPrimaryUser() {
    const { username, email } = newPrimaryForm;
    if (!username || !email) {
      toast({ title: "Username and email are required", variant: "destructive" });
      return;
    }
    setCreatePrimaryLoading(true);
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
      setPrimaryUser({ id: data.id, username: data.username, displayName: data.displayName, email, isNew: true });
      form.setValue("email", email);
      toast({ title: `Account created for @${data.username} — a setup email has been sent` });
    } catch {
      toast({ title: "Failed to create account", variant: "destructive" });
    } finally {
      setCreatePrimaryLoading(false);
    }
  }

  async function searchFamilyMember() {
    const username = familySearch.trim();
    if (!username) return;
    setFamilySearchLoading(true);
    setFamilySearchResult({ found: false });
    try {
      const res = await fetch(`/api/users/search?username=${encodeURIComponent(username)}`, { credentials: "include" });
      const data = await res.json();
      setFamilySearchResult({ ...data, searched: true });
    } catch {
      setFamilySearchResult({ found: false, searched: true });
    } finally {
      setFamilySearchLoading(false);
    }
  }

  async function createFamilyMember() {
    const { username, email, shirtSize, shirtMaterial } = newFamilyForm;
    if (!username || !email || !shirtSize || !shirtMaterial) {
      toast({ title: "All fields are required", variant: "destructive" });
      return;
    }
    setCreateFamilyLoading(true);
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
      setNewFamilyForm({ username: "", email: "", shirtSize: "", shirtMaterial: "" });
      toast({ title: `Account created for @${data.username} — a setup email has been sent` });
    } catch {
      toast({ title: "Failed to create account", variant: "destructive" });
    } finally {
      setCreateFamilyLoading(false);
    }
  }

  function addFamilyMember(user: FamilyMember) {
    if (familyMembers.some((m) => m.id === user.id)) return;
    if (primaryUser && user.id === primaryUser.id) {
      toast({ title: "That user is already the primary member", variant: "destructive" });
      return;
    }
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

  const mutation = useMutation({
    mutationFn: async (data: InsertMembershipApplication) => {
      return apiRequest("POST", "/api/admin/membership/enroll", {
        ...data,
        membershipType,
        familyMemberIds: familyMembers.map((m) => m.id),
        familyMemberShirtSizes: familyMembers.map((m) => m.shirtSize),
        familyMemberShirtMaterials: familyMembers.map((m) => m.shirtMaterial),
        targetUserId: primaryUser?.id ?? null,
      });
    },
    onSuccess: (_, data) => {
      setEnrolledName(data.fullName || primaryUser?.displayName || primaryUser?.username || "Member");
      setSubmitted(true);
      queryClient.invalidateQueries({ queryKey: ["/api/admin/membership"] });
    },
    onError: (err: any) => {
      toast({
        title: "Enrollment failed",
        description: err?.message || "Something went wrong. Please try again.",
        variant: "destructive",
      });
    },
  });

  function handleSubmit(data: InsertMembershipApplication) {
    if (!primaryUser) {
      toast({ title: "Please select or create the primary member first", variant: "destructive" });
      return;
    }
    const incomplete = familyMembers.filter((m) => !m.shirtSize || !m.shirtMaterial);
    if (incomplete.length > 0) {
      toast({ title: "Please select shirt size and material for all family members", variant: "destructive" });
      return;
    }
    mutation.mutate(data);
  }

  const familyPrice = calcFamilyPrice(familyMembers.length);

  if (!user || (user.role !== "admin" && user.role !== "superadmin")) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-bold">Admin Enrollment</h1>
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground">
            You don't have permission to access this page.
          </CardContent>
        </Card>
      </div>
    );
  }

  if (submitted) {
    return (
      <div className="space-y-6">
        <div className="flex items-center gap-3">
          <Link href="/admin">
            <Button variant="ghost" size="sm" data-testid="button-back-admin">
              <ArrowLeft className="w-4 h-4 mr-1" />
              Admin Panel
            </Button>
          </Link>
          <h1 className="text-2xl font-bold" data-testid="text-enroll-title">
            Enroll a Member
          </h1>
        </div>
        <Card>
          <CardContent className="py-16 flex flex-col items-center gap-4 text-center">
            <CheckCircle className="w-16 h-16 text-primary" data-testid="icon-enroll-success" />
            <h2 className="text-xl font-bold" data-testid="text-enroll-success-heading">
              Enrollment Complete!
            </h2>
            <p className="text-muted-foreground max-w-md" data-testid="text-enroll-success-message">
              <strong>{enrolledName}</strong> has been enrolled for {CURRENT_YEAR} CVDGA membership.
            </p>
            <div className="flex gap-3 mt-2">
              <Button onClick={() => { setSubmitted(false); setPrimaryUser(null); form.reset(); setFamilyMembers([]); setMembershipType("single"); }} data-testid="button-enroll-another">
                <UserPlus className="w-4 h-4 mr-2" />
                Enroll Another
              </Button>
              <Link href="/admin">
                <Button variant="outline" data-testid="button-back-to-admin">
                  Back to Admin Panel
                </Button>
              </Link>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-3">
        <Link href="/admin">
          <Button variant="ghost" size="sm" data-testid="button-back-admin">
            <ArrowLeft className="w-4 h-4 mr-1" />
            Admin Panel
          </Button>
        </Link>
        <h1 className="text-2xl font-bold" data-testid="text-enroll-title">
          Enroll a Member
        </h1>
      </div>

      <Card className="border-primary/30 bg-primary/5">
        <CardContent className="pt-4 pb-3">
          <div className="flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-primary mt-0.5 flex-shrink-0" />
            <p className="text-sm text-muted-foreground">
              You're submitting this application as an admin on behalf of another member. If you create a new account, that person will receive an email to set their password.
            </p>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg">Primary Member</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {primaryUser ? (
            <div className="flex items-center justify-between p-3 rounded-md border bg-muted/30" data-testid="selected-primary-user">
              <div>
                <span className="font-medium">{primaryUser.displayName || primaryUser.username}</span>
                <span className="text-sm text-muted-foreground ml-2">@{primaryUser.username}</span>
                {primaryUser.isNew && (
                  <span className="ml-2 text-xs bg-primary/10 text-primary px-1.5 py-0.5 rounded">new account</span>
                )}
                {primaryUser.email && (
                  <div className="text-xs text-muted-foreground mt-0.5">{primaryUser.email}</div>
                )}
              </div>
              <button
                type="button"
                onClick={() => { setPrimaryUser(null); form.setValue("email", ""); }}
                className="text-muted-foreground hover:text-destructive"
                data-testid="button-clear-primary-user"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <>
              <div className="flex gap-2 border-b pb-2">
                <button
                  type="button"
                  onClick={() => setPrimaryMode("search")}
                  className={`text-sm px-3 py-1 rounded-md transition-colors ${primaryMode === "search" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                  data-testid="button-primary-mode-search"
                >
                  <Search className="w-3 h-3 inline mr-1" />
                  Find existing user
                </button>
                <button
                  type="button"
                  onClick={() => setPrimaryMode("create")}
                  className={`text-sm px-3 py-1 rounded-md transition-colors ${primaryMode === "create" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                  data-testid="button-primary-mode-create"
                >
                  <UserPlus className="w-3 h-3 inline mr-1" />
                  Create new account
                </button>
              </div>

              {primaryMode === "search" && (
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <Input
                      placeholder="Enter site username..."
                      value={primarySearch}
                      onChange={(e) => { setPrimarySearch(e.target.value); setPrimarySearchResult({ found: false }); }}
                      onKeyDown={(e) => e.key === "Enter" && (e.preventDefault(), searchPrimaryUser())}
                      data-testid="input-primary-search"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      onClick={searchPrimaryUser}
                      disabled={primarySearchLoading || !primarySearch.trim()}
                      data-testid="button-primary-search"
                    >
                      {primarySearchLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
                    </Button>
                  </div>
                  {primarySearchResult.searched && (
                    <div className="text-sm" data-testid="primary-search-result">
                      {!primarySearchResult.found ? (
                        <p className="text-destructive">No user found with that username.</p>
                      ) : primarySearchResult.hasMembership ? (
                        <div className="space-y-2">
                          <p className="text-amber-600 dark:text-amber-400">
                            <strong>@{primarySearchResult.user?.username}</strong> already has a {CURRENT_YEAR} membership.
                          </p>
                          <Button
                            type="button"
                            size="sm"
                            variant="outline"
                            onClick={() => setPrimaryUser(primarySearchResult.user!)}
                            data-testid="button-select-primary-anyway"
                          >
                            <Plus className="w-3 h-3 mr-1" />
                            Enroll Anyway
                          </Button>
                        </div>
                      ) : (
                        <div className="flex items-center gap-3 p-2 rounded-md border bg-muted/30">
                          <span>
                            <strong>{primarySearchResult.user?.displayName || primarySearchResult.user?.username}</strong>{" "}
                            (@{primarySearchResult.user?.username})
                          </span>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() => setPrimaryUser(primarySearchResult.user!)}
                            data-testid="button-select-primary-user"
                          >
                            <Plus className="w-3 h-3 mr-1" />
                            Select
                          </Button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}

              {primaryMode === "create" && (
                <div className="space-y-3 rounded-md border p-3 bg-muted/20">
                  <p className="text-xs text-muted-foreground">
                    Create a CVDGA account for this member. They'll receive an email to set their password and activate the account.
                  </p>
                  <div className="grid sm:grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-xs font-medium">Username *</label>
                      <Input
                        placeholder="john_smith"
                        value={newPrimaryForm.username}
                        onChange={(e) => setNewPrimaryForm((p) => ({ ...p, username: e.target.value }))}
                        data-testid="input-new-primary-username"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-xs font-medium">Email *</label>
                      <Input
                        type="email"
                        placeholder="john@example.com"
                        value={newPrimaryForm.email}
                        onChange={(e) => setNewPrimaryForm((p) => ({ ...p, email: e.target.value }))}
                        data-testid="input-new-primary-email"
                      />
                    </div>
                  </div>
                  <Button
                    type="button"
                    size="sm"
                    onClick={createPrimaryUser}
                    disabled={createPrimaryLoading || !newPrimaryForm.username || !newPrimaryForm.email}
                    data-testid="button-create-primary-user"
                  >
                    {createPrimaryLoading ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <UserPlus className="w-3 h-3 mr-1" />}
                    Create Account &amp; Continue
                  </Button>
                </div>
              )}
            </>
          )}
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
                $15 for the primary + 1 family member, then $5 per additional member.
              </div>
            </button>
          </div>
          {membershipType === "family" && familyMembers.length > 0 && (
            <div className="text-sm text-muted-foreground px-1">
              Total:{" "}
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
                onClick={() => setFamilyAddMode("search")}
                className={`text-sm px-3 py-1 rounded-md transition-colors ${familyAddMode === "search" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                data-testid="button-family-mode-search"
              >
                <Search className="w-3 h-3 inline mr-1" />
                Find existing user
              </button>
              <button
                type="button"
                onClick={() => setFamilyAddMode("create")}
                className={`text-sm px-3 py-1 rounded-md transition-colors ${familyAddMode === "create" ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:text-foreground"}`}
                data-testid="button-family-mode-create"
              >
                <UserPlus className="w-3 h-3 inline mr-1" />
                Create new account
              </button>
            </div>

            {familyAddMode === "search" && (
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
                    disabled={familySearchLoading || !familySearch.trim()}
                    data-testid="button-family-search"
                  >
                    {familySearchLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Search className="w-4 h-4" />}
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
                        <strong>@{familySearchResult.user?.username}</strong> is already on the list.
                      </p>
                    ) : primaryUser && familySearchResult.user?.id === primaryUser.id ? (
                      <p className="text-destructive">
                        <strong>@{familySearchResult.user?.username}</strong> is the primary member.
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

            {familyAddMode === "create" && (
              <div className="space-y-3 rounded-md border p-3 bg-muted/20">
                <p className="text-xs text-muted-foreground">
                  Create a CVDGA account for a family member. They'll receive an email to set their password and activate the account.
                </p>
                <div className="grid sm:grid-cols-2 gap-3">
                  <div className="space-y-1">
                    <label className="text-xs font-medium">Username *</label>
                    <Input
                      placeholder="jane_smith"
                      value={newFamilyForm.username}
                      onChange={(e) => setNewFamilyForm((p) => ({ ...p, username: e.target.value }))}
                      data-testid="input-new-family-username"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium">Email *</label>
                    <Input
                      type="email"
                      placeholder="jane@example.com"
                      value={newFamilyForm.email}
                      onChange={(e) => setNewFamilyForm((p) => ({ ...p, email: e.target.value }))}
                      data-testid="input-new-family-email"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium">Shirt Size *</label>
                    <Select
                      value={newFamilyForm.shirtSize}
                      onValueChange={(val) => setNewFamilyForm((p) => ({ ...p, shirtSize: val, shirtMaterial: "" }))}
                    >
                      <SelectTrigger data-testid="select-new-family-size">
                        <SelectValue placeholder="Select size..." />
                      </SelectTrigger>
                      <SelectContent>
                        {getAvailableSizesFor(newFamilyForm.shirtSize, newFamilyForm.shirtMaterial).map((s) => (
                          <SelectItem key={s} value={s}>{s}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-xs font-medium">Shirt Material *</label>
                    <Select
                      value={newFamilyForm.shirtMaterial}
                      onValueChange={(val) => setNewFamilyForm((p) => ({ ...p, shirtMaterial: val }))}
                      disabled={!newFamilyForm.shirtSize}
                    >
                      <SelectTrigger data-testid="select-new-family-material">
                        <SelectValue placeholder="Select material..." />
                      </SelectTrigger>
                      <SelectContent>
                        {getAvailableMaterialsFor(newFamilyForm.shirtSize, newFamilyForm.shirtSize, newFamilyForm.shirtMaterial).map((mat) => (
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
                  disabled={createFamilyLoading || !newFamilyForm.username || !newFamilyForm.email || !newFamilyForm.shirtSize || !newFamilyForm.shirtMaterial}
                  data-testid="button-create-family-member"
                >
                  {createFamilyLoading ? <Loader2 className="w-3 h-3 mr-1 animate-spin" /> : <UserPlus className="w-3 h-3 mr-1" />}
                  Create &amp; Add
                </Button>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-lg">Member Information</CardTitle>
        </CardHeader>
        <CardContent>
          <Form {...form}>
            <form
              onSubmit={form.handleSubmit(handleSubmit)}
              className="space-y-4"
              data-testid="form-enroll"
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
                    <FormLabel>Would they like to receive the quarterly report via email?</FormLabel>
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
                    <FormLabel>Would they like to volunteer for work days at the courses?</FormLabel>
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
                      What would they like the club to accomplish this year?{" "}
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

              <div className="rounded-md border border-border bg-muted/30 p-4 space-y-2">
                <p className="text-sm font-medium">Payment</p>
                <p className="text-xs text-muted-foreground">
                  Collect dues (
                  {membershipType === "family" ? `$${familyPrice} family` : "$10 individual"}
                  ) from the member at the next available event or league night.
                </p>
              </div>

              {!primaryUser && (
                <p className="text-sm text-amber-600 dark:text-amber-400" data-testid="text-no-primary-warning">
                  ⚠ Please select or create the primary member above before submitting.
                </p>
              )}

              <Button
                type="submit"
                className="w-full sm:w-auto"
                disabled={mutation.isPending || !primaryUser}
                data-testid="button-submit-enroll"
              >
                {mutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Enrolling...
                  </>
                ) : (
                  "Submit Enrollment"
                )}
              </Button>
            </form>
          </Form>
        </CardContent>
      </Card>
    </div>
  );
}
