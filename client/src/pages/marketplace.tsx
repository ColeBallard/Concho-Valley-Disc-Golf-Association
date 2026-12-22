import { useState, useMemo, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { Link } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import {
  MARKETPLACE_CATEGORIES,
  MARKETPLACE_CONDITIONS,
  MARKETPLACE_STATUSES,
  type MarketplaceCategory,
  type MarketplaceCondition,
  type MarketplaceFulfillmentMethod,
  type MarketplacePaymentMethod,
  type MarketplaceRequestType,
  type MarketplaceListingWithSeller,
  type MarketplaceRequestWithListing,
  type ShirtInventoryItem,
  APPAREL_SIZES,
  CLUB_SHIRT_INVENTORY_SOURCE,
} from "@shared/schema";
import {
  ApparelSizeSelector,
  InventoryStockSummary,
  ListingApparelSummary,
  MarketplaceVariantSelector,
  formatApparelVariant,
  inventoryTotalQuantity,
  isClubShirtInventoryListing,
} from "@/components/marketplace-variant-selector";
import {
  MarketplaceOfferModal,
  formatCents,
  formatListingPrice,
  paymentMethodLabel,
  requestStatusBadge,
  buildVenmoUrl,
  buildCashAppUrl,
  buildPaypalUrl,
} from "@/components/marketplace-offer-modal";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Switch } from "@/components/ui/switch";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Store,
  Plus,
  Search,
  MapPin,
  Disc,
  ShoppingBag,
  Shirt,
  Tag,
  Package,
  Target,
  Upload,
  X,
  Pencil,
  Trash2,
  Check,
  Clock,
  Copy,
  ExternalLink,
  User as UserIcon,
  Handshake,
  Inbox,
  Send,
  Shield,
  Truck,
  MessageSquare,
  ArrowLeftRight,
} from "lucide-react";

function statusBadgeConfig(status: string): { label: string; className: string } {
  if (status === "available") {
    return {
      label: "Available",
      className: "bg-emerald-600 text-white border-emerald-700 hover:bg-emerald-600",
    };
  }
  if (status === "pending") {
    return {
      label: "Pending",
      className: "bg-amber-500 text-amber-950 border-amber-600 hover:bg-amber-500",
    };
  }
  return {
    label: "Sold",
    className: "bg-muted text-muted-foreground border-border hover:bg-muted",
  };
}

function shippingLabel(shippingCostCents: number | null): string {
  if (shippingCostCents === 0) return "Free ship";
  if (shippingCostCents != null && shippingCostCents > 0) {
    return `Ships +$${(shippingCostCents / 100).toFixed(2)}`;
  }
  return "Ships";
}

function compareListingPrices(
  a: number | null | undefined,
  b: number | null | undefined,
  direction: "asc" | "desc",
): number {
  const aMissing = a == null;
  const bMissing = b == null;
  if (aMissing && bMissing) return 0;
  if (aMissing) return 1;
  if (bMissing) return -1;
  return direction === "asc" ? a - b : b - a;
}

function CategoryIcon({ category, className = "w-8 h-8" }: { category: string; className?: string }) {
  switch (category) {
    case "Discs":
      return <Disc className={className} />;
    case "Bags & Carts":
      return <ShoppingBag className={className} />;
    case "Baskets":
      return <Target className={className} />;
    case "Apparel":
      return <Shirt className={className} />;
    case "Club Merch":
      return <Tag className={className} />;
    default:
      return <Package className={className} />;
  }
}

function ListingThumbnail({
  imageUrl,
  title,
  category,
  className = "aspect-[4/3]",
}: {
  imageUrl: string | null;
  title: string;
  category: string;
  className?: string;
}) {
  const [imgError, setImgError] = useState(false);

  if (imageUrl && !imgError) {
    return (
      <div className={`w-full ${className} bg-muted overflow-hidden relative`}>
        <img
          src={imageUrl}
          alt={title}
          onError={() => setImgError(true)}
          className="w-full h-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
        />
      </div>
    );
  }

  return (
    <div
      className={`w-full ${className} bg-gradient-to-br from-primary/10 via-muted/60 to-accent/10 flex flex-col items-center justify-center text-primary/60 gap-1.5`}
    >
      <CategoryIcon category={category} className="w-10 h-10" />
      <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
        {category}
      </span>
    </div>
  );
}

interface ListingFormState {
  title: string;
  description: string;
  priceDollars: string;
  category: MarketplaceCategory;
  condition: MarketplaceCondition | "";
  discBrand: string;
  discMoldPlastic: string;
  discWeightGrams: string;
  apparelSize: string;
  apparelCustomSize: string;
  apparelMaterial: string;
  syncShirtInventory: boolean;
  imageUrl: string;
  allowPickup: boolean;
  pickupLocation: string;
  allowShipping: boolean;
  shippingCostDollars: string;
  acceptsOffers: boolean;
  acceptsInPerson: boolean;
  acceptsVenmo: boolean;
  venmoHandle: string;
  acceptsCashApp: boolean;
  cashAppTag: string;
  acceptsPaypal: boolean;
  paypalHandle: string;
  acceptsZelle: boolean;
  zelleInfo: string;
}

const defaultListingForm: ListingFormState = {
  title: "",
  description: "",
  priceDollars: "",
  category: "Discs",
  condition: "",
  discBrand: "",
  discMoldPlastic: "",
  discWeightGrams: "",
  apparelSize: "",
  apparelCustomSize: "",
  apparelMaterial: "",
  syncShirtInventory: false,
  imageUrl: "",
  allowPickup: true,
  pickupLocation: "",
  allowShipping: false,
  shippingCostDollars: "",
  acceptsOffers: true,
  acceptsInPerson: true,
  acceptsVenmo: false,
  venmoHandle: "",
  acceptsCashApp: false,
  cashAppTag: "",
  acceptsPaypal: false,
  paypalHandle: "",
  acceptsZelle: false,
  zelleInfo: "",
};

function listingToFormState(listing: MarketplaceListingWithSeller): ListingFormState {
  return {
    title: listing.title,
    description: listing.description,
    priceDollars: listing.priceCents != null ? (listing.priceCents / 100).toFixed(2) : "",
    category: listing.category as MarketplaceCategory,
    condition: (listing.condition as MarketplaceCondition) || "",
    discBrand: listing.discBrand || "",
    discMoldPlastic: listing.discMoldPlastic || "",
    discWeightGrams: listing.discWeightGrams ? String(listing.discWeightGrams) : "",
    apparelSize: listing.apparelSize
      ? (APPAREL_SIZES as readonly string[]).includes(listing.apparelSize)
        ? listing.apparelSize
        : "__custom__"
      : "",
    apparelCustomSize:
      listing.apparelSize && !(APPAREL_SIZES as readonly string[]).includes(listing.apparelSize)
        ? listing.apparelSize
        : "",
    apparelMaterial: listing.apparelMaterial || "",
    syncShirtInventory: listing.inventorySource === CLUB_SHIRT_INVENTORY_SOURCE,
    imageUrl: listing.imageUrl || "",
    allowPickup: listing.allowPickup,
    pickupLocation: listing.pickupLocation || "",
    allowShipping: listing.allowShipping,
    shippingCostDollars:
      listing.shippingCostCents != null ? (listing.shippingCostCents / 100).toFixed(2) : "",
    acceptsOffers: listing.acceptsOffers,
    acceptsInPerson: listing.acceptsInPerson,
    acceptsVenmo: listing.acceptsVenmo,
    venmoHandle: listing.venmoHandle || "",
    acceptsCashApp: listing.acceptsCashApp,
    cashAppTag: listing.cashAppTag || "",
    acceptsPaypal: listing.acceptsPaypal,
    paypalHandle: listing.paypalHandle || "",
    acceptsZelle: listing.acceptsZelle,
    zelleInfo: listing.zelleInfo || "",
  };
}

export default function MarketplacePage() {
  const { user, isAuthenticated, isAdmin } = useAuth();
  const { toast } = useToast();

  const [activeTab, setActiveTab] = useState("browse");
  const [searchQuery, setSearchQuery] = useState("");
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [conditionFilter, setConditionFilter] = useState<string>("all");
  const [statusFilter, setStatusFilter] = useState<string>("active");
  const [fulfillmentFilter, setFulfillmentFilter] = useState<string>("all");
  const [sortBy, setSortBy] = useState<string>("newest");

  const [selectedListingId, setSelectedListingId] = useState<number | null>(null);
  const [activeOfferId, setActiveOfferId] = useState<number | null>(null);
  const [listingFormOpen, setListingFormOpen] = useState(false);
  const [editingListing, setEditingListing] = useState<MarketplaceListingWithSeller | null>(null);
  const [formState, setFormState] = useState<ListingFormState>(defaultListingForm);
  const [uploadingImage, setUploadingImage] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [deleteTarget, setDeleteTarget] = useState<MarketplaceListingWithSeller | null>(null);

  // Buy Now / Make an Offer form state inside listing detail modal
  const [showOfferForm, setShowOfferForm] = useState(false);
  const [reqType, setReqType] = useState<MarketplaceRequestType>("buy_now");
  const [reqOfferDollars, setReqOfferDollars] = useState("");
  const [reqFulfillment, setReqFulfillment] = useState<MarketplaceFulfillmentMethod>("pickup");
  const [reqShippingName, setReqShippingName] = useState("");
  const [reqShippingAddress, setReqShippingAddress] = useState("");
  const [reqBuyerName, setReqBuyerName] = useState("");
  const [reqBuyerEmail, setReqBuyerEmail] = useState("");
  const [reqBuyerPhone, setReqBuyerPhone] = useState("");
  const [reqPaymentMethod, setReqPaymentMethod] = useState<MarketplacePaymentMethod>("in_person");
  const [reqMessage, setReqMessage] = useState("");
  const [reqMaterial, setReqMaterial] = useState("");
  const [reqSize, setReqSize] = useState("");

  const { data: listings = [], isLoading: loadingListings } = useQuery<MarketplaceListingWithSeller[]>({
    queryKey: ["/api/marketplace/listings"],
  });

  const { data: myListings = [], isLoading: loadingMyListings } = useQuery<MarketplaceListingWithSeller[]>({
    queryKey: ["/api/marketplace/my-listings"],
    enabled: isAuthenticated,
  });

  const { data: incomingRequests = [], isLoading: loadingIncoming } = useQuery<MarketplaceRequestWithListing[]>({
    queryKey: ["/api/marketplace/requests/incoming"],
    enabled: isAuthenticated,
  });

  const { data: outgoingRequests = [], isLoading: loadingOutgoing } = useQuery<MarketplaceRequestWithListing[]>({
    queryKey: ["/api/marketplace/requests/outgoing"],
    enabled: isAuthenticated,
  });

  const { data: availableShirtInventory = [] } = useQuery<ShirtInventoryItem[]>({
    queryKey: ["/api/shirt-inventory/available"],
    enabled: isAdmin && listingFormOpen && formState.category === "Apparel" && formState.syncShirtInventory,
  });

  const sellerActionNeededCount = useMemo(
    () =>
      incomingRequests.filter(
        (r) => (r.status === "pending" || r.status === "countered") && r.lastOfferBy === "buyer"
      ).length,
    [incomingRequests]
  );

  const buyerActionNeededCount = useMemo(
    () =>
      outgoingRequests.filter(
        (r) => r.status === "countered" && r.lastOfferBy === "seller"
      ).length,
    [outgoingRequests]
  );

  const selectedListing = useMemo(() => {
    if (selectedListingId == null) return null;
    return (
      listings.find((l) => l.id === selectedListingId) ||
      myListings.find((l) => l.id === selectedListingId) ||
      null
    );
  }, [selectedListingId, listings, myListings]);

  const activeOffer = useMemo(() => {
    if (activeOfferId == null) return null;
    return (
      incomingRequests.find((r) => r.id === activeOfferId) ||
      outgoingRequests.find((r) => r.id === activeOfferId) ||
      null
    );
  }, [activeOfferId, incomingRequests, outgoingRequests]);

  useEffect(() => {
    if (selectedListing) {
      setShowOfferForm(false);
      setReqType(selectedListing.priceCents == null ? "offer" : "buy_now");
      setReqOfferDollars(
        selectedListing.priceCents != null ? (selectedListing.priceCents / 100).toFixed(2) : "",
      );
      setReqFulfillment(selectedListing.allowPickup ? "pickup" : "shipping");
      setReqBuyerName(user?.displayName || user?.username || "");
      setReqShippingName(user?.displayName || user?.username || "");
      setReqShippingAddress("");
      setReqBuyerEmail(user?.email || "");
      setReqBuyerPhone("");
      setReqMessage("");
      setReqMaterial("");
      setReqSize("");

      if (selectedListing.acceptsVenmo) setReqPaymentMethod("venmo");
      else if (selectedListing.acceptsCashApp) setReqPaymentMethod("cash_app");
      else if (selectedListing.acceptsPaypal) setReqPaymentMethod("paypal");
      else if (selectedListing.acceptsZelle) setReqPaymentMethod("zelle");
      else setReqPaymentMethod("in_person");
    }
  }, [selectedListingId, selectedListing?.id, user]);

  const filteredListings = useMemo(() => {
    let result = [...listings];

    if (statusFilter === "active") {
      result = result.filter((l) => l.status !== "sold");
    } else if (statusFilter !== "all") {
      result = result.filter((l) => l.status === statusFilter);
    }

    if (categoryFilter !== "all") {
      result = result.filter((l) => l.category === categoryFilter);
    }

    if (conditionFilter !== "all") {
      result = result.filter((l) => l.condition === conditionFilter);
    }

    if (fulfillmentFilter === "pickup") {
      result = result.filter((l) => l.allowPickup);
    } else if (fulfillmentFilter === "shipping") {
      result = result.filter((l) => l.allowShipping);
    }

    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      result = result.filter(
        (l) =>
          l.title.toLowerCase().includes(q) ||
          l.description.toLowerCase().includes(q) ||
          (l.discBrand && l.discBrand.toLowerCase().includes(q)) ||
          (l.discMoldPlastic && l.discMoldPlastic.toLowerCase().includes(q)) ||
          l.sellerName.toLowerCase().includes(q) ||
          (l.pickupLocation && l.pickupLocation.toLowerCase().includes(q))
      );
    }

    if (sortBy === "price_asc" || sortBy === "price_desc") {
      result.sort((a, b) =>
        compareListingPrices(a.priceCents, b.priceCents, sortBy === "price_asc" ? "asc" : "desc"),
      );
    } else {
      result.sort(
        (a, b) =>
          new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime()
      );
    }

    return result;
  }, [listings, statusFilter, categoryFilter, conditionFilter, fulfillmentFilter, searchQuery, sortBy]);

  const invalidateMarketplaceQueries = () => {
    queryClient.invalidateQueries({ queryKey: ["/api/marketplace/listings"] });
    queryClient.invalidateQueries({ queryKey: ["/api/marketplace/my-listings"] });
    queryClient.invalidateQueries({ queryKey: ["/api/marketplace/requests/incoming"] });
    queryClient.invalidateQueries({ queryKey: ["/api/marketplace/requests/outgoing"] });
    queryClient.invalidateQueries({ queryKey: ["/api/shirt-inventory/available"] });
  };

  const createListingMutation = useMutation({
    mutationFn: async (payload: Record<string, unknown>) => {
      const res = await apiRequest("POST", "/api/marketplace/listings", payload);
      return res.json();
    },
    onSuccess: () => {
      invalidateMarketplaceQueries();
      setListingFormOpen(false);
      setEditingListing(null);
      setFormState(defaultListingForm);
      toast({ title: "Listing posted", description: "Your item is now live in the CVDGA Marketplace." });
    },
    onError: (err: Error) => {
      toast({
        title: "Could not post listing",
        description: err.message.replace(/^\d+:\s*/, ""),
        variant: "destructive",
      });
    },
  });

  const updateListingMutation = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Record<string, unknown> }) => {
      const res = await apiRequest("PATCH", `/api/marketplace/listings/${id}`, data);
      return res.json();
    },
    onSuccess: () => {
      invalidateMarketplaceQueries();
      setListingFormOpen(false);
      setEditingListing(null);
      toast({ title: "Listing updated" });
    },
    onError: (err: Error) => {
      toast({
        title: "Update failed",
        description: err.message.replace(/^\d+:\s*/, ""),
        variant: "destructive",
      });
    },
  });

  const deleteListingMutation = useMutation({
    mutationFn: async (id: number) => {
      await apiRequest("DELETE", `/api/marketplace/listings/${id}`);
    },
    onSuccess: () => {
      invalidateMarketplaceQueries();
      if (deleteTarget && selectedListingId === deleteTarget.id) {
        setSelectedListingId(null);
      }
      setDeleteTarget(null);
      toast({ title: "Listing removed" });
    },
    onError: (err: Error) => {
      toast({
        title: "Delete failed",
        description: err.message.replace(/^\d+:\s*/, ""),
        variant: "destructive",
      });
    },
  });

  const createRequestMutation = useMutation({
    mutationFn: async ({ listingId, data }: { listingId: number; data: Record<string, unknown> }) => {
      const res = await apiRequest("POST", `/api/marketplace/listings/${listingId}/requests`, data);
      return res.json();
    },
    onSuccess: (created) => {
      invalidateMarketplaceQueries();
      setShowOfferForm(false);
      setSelectedListingId(null);
      setActiveTab("outgoing");
      setActiveOfferId(created.id);
      toast({
        title: reqType === "offer" ? "Offer sent!" : "Purchase request sent!",
        description: "You can message the seller and track responses right here.",
      });
    },
    onError: (err: Error) => {
      toast({
        title: "Request failed",
        description: err.message.replace(/^\d+:\s*/, ""),
        variant: "destructive",
      });
    },
  });

  const openCreateModal = () => {
    setEditingListing(null);
    setFormState(defaultListingForm);
    setListingFormOpen(true);
  };

  const openEditModal = (listing: MarketplaceListingWithSeller) => {
    setEditingListing(listing);
    setFormState(listingToFormState(listing));
    setListingFormOpen(true);
  };

  const handleImageFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast({ title: "Invalid file", description: "Please choose an image file.", variant: "destructive" });
      return;
    }
    if (file.size > 10 * 1024 * 1024) {
      toast({ title: "File too large", description: "Image must be under 10MB.", variant: "destructive" });
      return;
    }
    setUploadingImage(true);
    try {
      const fd = new FormData();
      fd.append("image", file);
      const res = await fetch("/api/marketplace/upload", {
        method: "POST",
        body: fd,
        credentials: "include",
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({ message: "Upload failed" }));
        throw new Error(err.message || "Upload failed");
      }
      const data = await res.json();
      setFormState((prev) => ({ ...prev, imageUrl: data.url }));
      toast({ title: "Photo uploaded" });
    } catch (err: any) {
      toast({ title: "Upload failed", description: err.message, variant: "destructive" });
    } finally {
      setUploadingImage(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleSubmitListing = (e: React.FormEvent) => {
    e.preventDefault();
    const priceBlank = formState.priceDollars.trim() === "";
    const parsedPrice = priceBlank ? null : parseFloat(formState.priceDollars);
    if (!priceBlank && (parsedPrice == null || isNaN(parsedPrice) || parsedPrice < 0)) {
      toast({ title: "Invalid price", description: "Enter a valid price in dollars, or leave it blank for offers.", variant: "destructive" });
      return;
    }
    if (!formState.allowPickup && !formState.allowShipping) {
      toast({
        title: "Fulfillment required",
        description: "Enable at least one option: Local Pickup or Shipping.",
        variant: "destructive",
      });
      return;
    }

    let shippingCostCents: number | null = null;
    if (formState.allowShipping && formState.shippingCostDollars.trim() !== "") {
      const parsedShip = parseFloat(formState.shippingCostDollars);
      if (isNaN(parsedShip) || parsedShip < 0) {
        toast({ title: "Invalid shipping cost", description: "Enter 0 for free shipping or a valid dollar amount.", variant: "destructive" });
        return;
      }
      shippingCostCents = Math.round(parsedShip * 100);
    }

    if (
      !formState.acceptsInPerson &&
      !formState.acceptsVenmo &&
      !formState.acceptsCashApp &&
      !formState.acceptsPaypal &&
      !formState.acceptsZelle
    ) {
      toast({ title: "Payment method required", description: "Select at least one payment method.", variant: "destructive" });
      return;
    }
    if (formState.acceptsVenmo && !formState.venmoHandle.trim()) {
      toast({ title: "Venmo handle required", description: "Enter your Venmo @handle.", variant: "destructive" });
      return;
    }
    if (formState.acceptsCashApp && !formState.cashAppTag.trim()) {
      toast({ title: "Cash App $cashtag required", description: "Enter your Cash App $cashtag.", variant: "destructive" });
      return;
    }
    if (formState.acceptsPaypal && !formState.paypalHandle.trim()) {
      toast({ title: "PayPal info required", description: "Enter your PayPal.me link or PayPal email.", variant: "destructive" });
      return;
    }
    if (formState.acceptsZelle && !formState.zelleInfo.trim()) {
      toast({ title: "Zelle info required", description: "Enter your Zelle email or phone number.", variant: "destructive" });
      return;
    }

    const weightVal = formState.discWeightGrams.trim() ? parseInt(formState.discWeightGrams.trim(), 10) : null;
    if (weightVal !== null && (isNaN(weightVal) || weightVal < 50 || weightVal > 250)) {
      toast({ title: "Invalid disc weight", description: "Disc weight must be between 50g and 250g.", variant: "destructive" });
      return;
    }

    const isApparel = formState.category === "Apparel";
    const syncInventory = isApparel && isAdmin && formState.syncShirtInventory;
    const resolvedApparelSize = !isApparel || syncInventory
      ? null
      : formState.apparelSize === "__custom__"
        ? (formState.apparelCustomSize.trim() || null)
        : (formState.apparelSize.trim() || null);

    const payload = {
      title: formState.title.trim(),
      description: formState.description.trim(),
      priceCents: parsedPrice == null ? null : Math.round(parsedPrice * 100),
      category: formState.category,
      condition: formState.condition || null,
      discBrand: formState.discBrand.trim() || null,
      discMoldPlastic: formState.discMoldPlastic.trim() || null,
      discWeightGrams: weightVal,
      apparelSize: resolvedApparelSize,
      apparelMaterial: !isApparel || syncInventory ? null : (formState.apparelMaterial.trim() || null),
      inventorySource: syncInventory ? CLUB_SHIRT_INVENTORY_SOURCE : null,
      imageUrl: formState.imageUrl.trim() || null,
      allowPickup: formState.allowPickup,
      pickupLocation: formState.allowPickup ? (formState.pickupLocation.trim() || null) : null,
      allowShipping: formState.allowShipping,
      shippingCostCents: formState.allowShipping ? shippingCostCents : null,
      acceptsOffers: parsedPrice == null ? true : formState.acceptsOffers,
      acceptsInPerson: formState.acceptsInPerson,
      acceptsVenmo: formState.acceptsVenmo,
      venmoHandle: formState.acceptsVenmo ? formState.venmoHandle.trim() : null,
      acceptsCashApp: formState.acceptsCashApp,
      cashAppTag: formState.acceptsCashApp ? formState.cashAppTag.trim() : null,
      acceptsPaypal: formState.acceptsPaypal,
      paypalHandle: formState.acceptsPaypal ? formState.paypalHandle.trim() : null,
      acceptsZelle: formState.acceptsZelle,
      zelleInfo: formState.acceptsZelle ? formState.zelleInfo.trim() : null,
    };

    if (editingListing) {
      updateListingMutation.mutate({ id: editingListing.id, data: payload });
    } else {
      createListingMutation.mutate(payload);
    }
  };

  const handleSubmitOfferOrOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedListing) return;

    if (selectedListing.priceCents == null && reqType !== "offer") {
      toast({
        title: "Offer required",
        description: "This listing has no set price. Please make an offer.",
        variant: "destructive",
      });
      return;
    }

    let offerAmountCents = selectedListing.priceCents ?? 0;
    if (reqType === "offer") {
      const parsed = parseFloat(reqOfferDollars);
      if (isNaN(parsed) || parsed < 0) {
        toast({ title: "Invalid offer", description: "Enter a valid dollar amount for your offer.", variant: "destructive" });
        return;
      }
      offerAmountCents = Math.round(parsed * 100);
    }

    if (reqFulfillment === "shipping") {
      if (reqShippingName.trim().length < 2 || reqShippingAddress.trim().length < 8) {
        toast({
          title: "Shipping address required",
          description: "Enter the recipient name and full mailing address for shipping.",
          variant: "destructive",
        });
        return;
      }
    }

    if (isClubShirtInventoryListing(selectedListing) && (!reqMaterial.trim() || !reqSize.trim())) {
      toast({
        title: "Size and material required",
        description: "Choose a material and an in-stock size before submitting.",
        variant: "destructive",
      });
      return;
    }

    createRequestMutation.mutate({
      listingId: selectedListing.id,
      data: {
        requestType: reqType,
        offerAmountCents,
        fulfillmentMethod: reqFulfillment,
        shippingName: reqFulfillment === "shipping" ? reqShippingName.trim() : null,
        shippingAddress: reqFulfillment === "shipping" ? reqShippingAddress.trim() : null,
        buyerName: reqBuyerName.trim(),
        buyerEmail: reqBuyerEmail.trim(),
        buyerPhone: reqBuyerPhone.trim() || null,
        paymentMethod: reqPaymentMethod,
        message: reqMessage.trim() || null,
        selectedMaterial: reqMaterial.trim() || selectedListing.apparelMaterial || null,
        selectedSize: reqSize.trim() || selectedListing.apparelSize || null,
      },
    });
  };

  const copyToClipboard = (value: string, label: string) => {
    navigator.clipboard.writeText(value);
    toast({ title: `Copied ${label}`, description: value });
  };

  const canManageListing = (listing: MarketplaceListingWithSeller) =>
    isAuthenticated && (listing.sellerId === user?.id || isAdmin);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-gradient-to-b from-primary/10 to-transparent p-5 rounded-md border-2 border-primary/20">
        <div>
          <div className="flex items-center gap-2.5">
            <Store className="w-7 h-7 text-primary shrink-0" />
            <h1 className="text-2xl font-bold tracking-tight" data-testid="text-marketplace-title">
              CVDGA Marketplace
            </h1>
          </div>
          <p className="text-sm text-muted-foreground mt-1">
            Buy, sell, and make offers with club members.
          </p>
        </div>
        <div className="shrink-0">
          {isAuthenticated ? (
            <Button onClick={openCreateModal} data-testid="button-post-item">
              <Plus className="w-4 h-4 mr-1.5" />
              Post item
            </Button>
          ) : (
            <Link href="/login">
              <Button variant="outline" data-testid="button-login-to-post">
                Log in to post
              </Button>
            </Link>
          )}
        </div>
      </div>

      {/* Main Tabs */}
      <Tabs value={activeTab} onValueChange={setActiveTab}>
        {isAuthenticated && (
          <TabsList className="flex flex-wrap h-auto gap-1">
            <TabsTrigger value="browse" data-testid="tab-browse">
              <Store className="w-4 h-4 mr-1.5" />
              Browse
            </TabsTrigger>
            <TabsTrigger value="my-listings" data-testid="tab-my-listings">
              <Package className="w-4 h-4 mr-1.5" />
              My Listings ({myListings.length})
            </TabsTrigger>
            <TabsTrigger value="incoming" data-testid="tab-incoming-requests">
              <Inbox className="w-4 h-4 mr-1.5" />
              Incoming
              {sellerActionNeededCount > 0 && (
                <Badge className="ml-1.5 px-1.5 py-0 text-[10px] bg-amber-500 text-amber-950">
                  {sellerActionNeededCount}
                </Badge>
              )}
            </TabsTrigger>
            <TabsTrigger value="outgoing" data-testid="tab-my-requests">
              <Send className="w-4 h-4 mr-1.5" />
              My Offers ({outgoingRequests.length})
              {buyerActionNeededCount > 0 && (
                <Badge className="ml-1.5 px-1.5 py-0 text-[10px] bg-blue-600 text-white">
                  {buyerActionNeededCount}
                </Badge>
              )}
            </TabsTrigger>
          </TabsList>
        )}

        {/* TAB 1: BROWSE MARKETPLACE */}
        <TabsContent value="browse" className="space-y-4 mt-4">
          <Card>
            <CardContent className="p-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                <div className="relative sm:col-span-2 lg:col-span-2">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                  <Input
                    placeholder="Search listings"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9"
                    data-testid="input-marketplace-search"
                  />
                </div>
                <Select value={categoryFilter} onValueChange={setCategoryFilter}>
                  <SelectTrigger data-testid="select-category-filter">
                    <SelectValue placeholder="Category" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All categories</SelectItem>
                    {MARKETPLACE_CATEGORIES.map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {cat}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={conditionFilter} onValueChange={setConditionFilter}>
                  <SelectTrigger data-testid="select-condition-filter">
                    <SelectValue placeholder="Condition" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">All conditions</SelectItem>
                    {MARKETPLACE_CONDITIONS.map((cond) => (
                      <SelectItem key={cond} value={cond}>
                        {cond}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <Select value={sortBy} onValueChange={setSortBy}>
                  <SelectTrigger data-testid="select-sort">
                    <SelectValue placeholder="Sort" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="newest">Newest</SelectItem>
                    <SelectItem value="price_asc">Price: Low–High</SelectItem>
                    <SelectItem value="price_desc">Price: High–Low</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 mt-3 pt-3 border-t border-border">
                <div className="flex flex-wrap items-center gap-1.5">
                  {[
                    { value: "active", label: "Active" },
                    { value: "available", label: "Available" },
                    { value: "sold", label: "Sold" },
                    { value: "all", label: "All" },
                  ].map((opt) => (
                    <Button
                      key={opt.value}
                      type="button"
                      size="sm"
                      variant={statusFilter === opt.value ? "default" : "outline"}
                      className="h-7 text-xs"
                      onClick={() => setStatusFilter(opt.value)}
                      data-testid={`filter-status-${opt.value}`}
                    >
                      {opt.label}
                    </Button>
                  ))}
                  <span className="text-border mx-1 hidden sm:inline">|</span>
                  {[
                    { value: "all", label: "All" },
                    { value: "shipping", label: "Ships" },
                    { value: "pickup", label: "Pickup" },
                  ].map((opt) => (
                    <Button
                      key={opt.value}
                      type="button"
                      size="sm"
                      variant={fulfillmentFilter === opt.value ? "secondary" : "ghost"}
                      className="h-7 text-xs"
                      onClick={() => setFulfillmentFilter(opt.value)}
                      data-testid={`filter-fulfillment-${opt.value}`}
                    >
                      {opt.label}
                    </Button>
                  ))}
                </div>
                <span className="text-xs text-muted-foreground" data-testid="text-listing-count">
                  {filteredListings.length} {filteredListings.length === 1 ? "item" : "items"}
                </span>
              </div>
            </CardContent>
          </Card>

          {loadingListings ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <Card key={i} className="overflow-hidden">
                  <Skeleton className="aspect-[4/3] w-full rounded-none" />
                  <CardContent className="p-4 space-y-2">
                    <Skeleton className="h-5 w-3/4" />
                    <Skeleton className="h-4 w-1/3" />
                    <Skeleton className="h-4 w-full" />
                  </CardContent>
                </Card>
              ))}
            </div>
          ) : filteredListings.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredListings.map((listing) => {
                const statusBadge = statusBadgeConfig(listing.status);
                const discMeta = [
                  listing.discBrand,
                  listing.discMoldPlastic,
                  listing.discWeightGrams ? `${listing.discWeightGrams}g` : null,
                ]
                  .filter(Boolean)
                  .join(" · ");

                return (
                  <Card
                    key={listing.id}
                    onClick={() => setSelectedListingId(listing.id)}
                    className="group cursor-pointer overflow-hidden flex flex-col hover:border-primary/50 transition-colors"
                    data-testid={`marketplace-listing-card-${listing.id}`}
                  >
                    <div className="relative">
                      <ListingThumbnail
                        imageUrl={listing.imageUrl}
                        title={listing.title}
                        category={listing.category}
                      />
                      <div className="absolute top-2.5 left-2.5 flex items-center gap-1">
                        <Badge
                          className={`text-[11px] ${statusBadge.className}`}
                          data-testid={`badge-status-${listing.id}`}
                        >
                          {statusBadge.label}
                        </Badge>
                        {listing.acceptsOffers && listing.status !== "sold" && (
                          <Badge className="text-[10px] bg-background/95 text-foreground border border-border">
                            OBO
                          </Badge>
                        )}
                      </div>
                      <div
                        className="absolute bottom-2.5 right-2.5 bg-background/95 backdrop-blur-sm border border-border rounded-md px-2.5 py-0.5 font-bold text-sm text-primary shadow-sm"
                        data-testid={`text-price-${listing.id}`}
                      >
                        {formatListingPrice(listing.priceCents)}
                      </div>
                    </div>

                    <CardContent className="p-4 flex-1 flex flex-col gap-2.5">
                      <div>
                        <h3 className="font-semibold text-sm leading-snug line-clamp-2 group-hover:text-primary transition-colors">
                          {listing.title}
                        </h3>
                        {discMeta && (
                          <p className="text-xs text-muted-foreground mt-0.5 truncate">{discMeta}</p>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        <Badge variant="secondary" className="text-[10px]">
                          {listing.category}
                        </Badge>
                        <ListingApparelSummary listing={listing} compact />
                        {listing.condition && (
                          <Badge variant="outline" className="text-[10px]">
                            {listing.condition}
                          </Badge>
                        )}
                        {listing.allowShipping && (
                          <Badge variant="outline" className="text-[10px] border-primary/40 text-primary">
                            <Truck className="w-2.5 h-2.5 mr-1" />
                            {shippingLabel(listing.shippingCostCents)}
                          </Badge>
                        )}
                        {listing.allowPickup && (
                          <Badge variant="outline" className="text-[10px]">
                            Local pickup
                          </Badge>
                        )}
                      </div>

                      <div className="mt-auto pt-2 border-t border-border space-y-1.5">
                        <div className="flex items-center justify-between text-xs text-muted-foreground gap-2">
                          <span className="flex items-center gap-1 truncate">
                            <UserIcon className="w-3 h-3 shrink-0" />
                            <span className="truncate">{listing.sellerName}</span>
                          </span>
                          {listing.allowPickup && listing.pickupLocation && (
                            <span className="flex items-center gap-1 truncate max-w-[55%]">
                              <MapPin className="w-3 h-3 shrink-0" />
                              <span className="truncate">{listing.pickupLocation}</span>
                            </span>
                          )}
                        </div>

                        <div className="flex flex-wrap gap-1">
                          {listing.acceptsVenmo && (
                            <Badge variant="outline" className="text-[10px] py-0 px-1.5 font-normal">
                              Venmo
                            </Badge>
                          )}
                          {listing.acceptsCashApp && (
                            <Badge variant="outline" className="text-[10px] py-0 px-1.5 font-normal">
                              Cash App
                            </Badge>
                          )}
                          {listing.acceptsPaypal && (
                            <Badge variant="outline" className="text-[10px] py-0 px-1.5 font-normal">
                              PayPal
                            </Badge>
                          )}
                          {listing.acceptsZelle && (
                            <Badge variant="outline" className="text-[10px] py-0 px-1.5 font-normal">
                              Zelle
                            </Badge>
                          )}
                          {listing.acceptsInPerson && (
                            <Badge variant="outline" className="text-[10px] py-0 px-1.5 font-normal">
                              Cash
                            </Badge>
                          )}
                        </div>
                      </div>
                    </CardContent>
                  </Card>
                );
              })}
            </div>
          ) : (
            <Card>
              <CardContent className="py-12 text-center space-y-3">
                <Store className="w-10 h-10 mx-auto text-muted-foreground" />
                <div>
                  <p className="font-medium">
                    {listings.length === 0 ? "No items listed yet" : "No matching items"}
                  </p>
                  <p className="text-sm text-muted-foreground mt-1">
                    {listings.length === 0
                      ? "Be the first member to post gear."
                      : "Try adjusting your filters."}
                  </p>
                </div>
                {listings.length === 0 ? (
                  isAuthenticated ? (
                    <Button onClick={openCreateModal} data-testid="button-post-first-item">
                      <Plus className="w-4 h-4 mr-1.5" />
                      Post item
                    </Button>
                  ) : (
                    <Link href="/login">
                      <Button>Log in to post</Button>
                    </Link>
                  )
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSearchQuery("");
                      setCategoryFilter("all");
                      setConditionFilter("all");
                      setFulfillmentFilter("all");
                      setStatusFilter("all");
                    }}
                  >
                    Reset filters
                  </Button>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>

        {/* TAB 2: MY LISTINGS */}
        {isAuthenticated && (
          <TabsContent value="my-listings" className="space-y-4 mt-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold">My Listings</h2>
              <Button size="sm" onClick={openCreateModal}>
                <Plus className="w-4 h-4 mr-1" />
                Post item
              </Button>
            </div>

            {loadingMyListings ? (
              <div className="space-y-3">
                {[1, 2].map((i) => (
                  <Skeleton key={i} className="h-24 w-full" />
                ))}
              </div>
            ) : myListings.length > 0 ? (
              <div className="space-y-3">
                {myListings.map((listing) => {
                  const statusBadge = statusBadgeConfig(listing.status);
                  return (
                    <Card key={listing.id} data-testid={`my-listing-${listing.id}`}>
                      <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center gap-4">
                        <div
                          onClick={() => setSelectedListingId(listing.id)}
                          className="w-full sm:w-28 shrink-0 rounded-md overflow-hidden cursor-pointer border"
                        >
                          <ListingThumbnail
                            imageUrl={listing.imageUrl}
                            title={listing.title}
                            category={listing.category}
                            className="aspect-[4/3]"
                          />
                        </div>

                        <div className="flex-1 min-w-0 space-y-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <button
                              type="button"
                              onClick={() => setSelectedListingId(listing.id)}
                              className="font-semibold text-sm hover:text-primary text-left truncate"
                            >
                              {listing.title}
                            </button>
                            <Badge className={`text-[10px] ${statusBadge.className}`}>
                              {statusBadge.label}
                            </Badge>
                            {listing.acceptsOffers && (
                              <Badge variant="outline" className="text-[10px]">
                                OBO
                              </Badge>
                            )}
                            {listing.pendingRequestCount > 0 && (
                              <Badge
                                variant="outline"
                                className="text-[10px] border-amber-500 text-amber-700 dark:text-amber-400"
                              >
                                {listing.pendingRequestCount} open{" "}
                                {listing.pendingRequestCount === 1 ? "offer" : "offers"}
                              </Badge>
                            )}
                          </div>
                          <div className="text-sm font-bold text-primary">
                            {formatListingPrice(listing.priceCents)}
                          </div>
                          <div className="text-xs text-muted-foreground flex flex-wrap gap-2">
                            <span>{listing.category}</span>
                            {listing.condition && (
                              <>
                                <span>·</span>
                                <span>{listing.condition}</span>
                              </>
                            )}
                            {(listing.apparelSize || listing.apparelMaterial || isClubShirtInventoryListing(listing)) && (
                              <>
                                <span>·</span>
                                <ListingApparelSummary listing={listing} compact />
                              </>
                            )}
                            {listing.allowShipping && (
                              <>
                                <span>·</span>
                                <span>{shippingLabel(listing.shippingCostCents)}</span>
                              </>
                            )}
                            {listing.allowPickup && (
                              <>
                                <span>·</span>
                                <span>Local Pickup</span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2 shrink-0">
                          <Select
                            value={listing.status}
                            onValueChange={(val) =>
                              updateListingMutation.mutate({ id: listing.id, data: { status: val } })
                            }
                          >
                            <SelectTrigger
                              className="w-32 h-8 text-xs"
                              data-testid={`select-my-status-${listing.id}`}
                            >
                              <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                              {MARKETPLACE_STATUSES.map((s) => (
                                <SelectItem key={s} value={s} className="capitalize">
                                  {s.charAt(0).toUpperCase() + s.slice(1)}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => openEditModal(listing)}
                            data-testid={`button-edit-listing-${listing.id}`}
                          >
                            <Pencil className="w-3.5 h-3.5 mr-1" />
                            Edit
                          </Button>
                          <Button
                            size="sm"
                            variant="outline"
                            className="text-destructive hover:text-destructive"
                            onClick={() => setDeleteTarget(listing)}
                            data-testid={`button-delete-listing-${listing.id}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            ) : (
              <Card>
                <CardContent className="py-10 text-center space-y-3">
                  <Package className="w-9 h-9 mx-auto text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">No listings yet.</p>
                  <Button size="sm" onClick={openCreateModal}>
                    <Plus className="w-4 h-4 mr-1.5" />
                    Post item
                  </Button>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        )}

        {/* TAB 3: INCOMING OFFERS / ORDERS (SELLER) */}
        {isAuthenticated && (
          <TabsContent value="incoming" className="space-y-4 mt-4">
            <div>
              <h2 className="text-lg font-semibold">Incoming Offers</h2>
              <p className="text-xs text-muted-foreground">
                Accept, counter, or message buyers.
              </p>
            </div>

            {loadingIncoming ? (
              <div className="space-y-3">
                {[1, 2].map((i) => (
                  <Skeleton key={i} className="h-24 w-full" />
                ))}
              </div>
            ) : incomingRequests.length > 0 ? (
              <div className="space-y-3">
                {incomingRequests.map((req) => {
                  const badge = requestStatusBadge(req.status);
                  const needsMyAction =
                    (req.status === "pending" || req.status === "countered") &&
                    req.lastOfferBy === "buyer";
                  return (
                    <Card
                      key={req.id}
                      className={`cursor-pointer hover:border-primary/50 transition-colors ${
                        needsMyAction ? "border-amber-500/60" : ""
                      }`}
                      onClick={() => setActiveOfferId(req.id)}
                      data-testid={`incoming-request-${req.id}`}
                    >
                      <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-sm">{req.listingTitle}</span>
                            <Badge className={`text-[10px] ${badge.className}`}>{badge.label}</Badge>
                            {needsMyAction && (
                              <Badge className="text-[10px] bg-amber-500 text-amber-950">
                                Action Needed
                              </Badge>
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-primary">
                              {formatCents(req.offerAmountCents)}
                              {req.fulfillmentMethod === "shipping" && req.shippingCostCents > 0
                                ? ` + ${formatCents(req.shippingCostCents)} ship`
                                : ""}
                            </span>
                            <span>·</span>
                            <span>From {req.buyerName}</span>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1">
                              {req.fulfillmentMethod === "shipping" ? (
                                <>
                                  <Truck className="w-3 h-3" /> Shipping
                                </>
                              ) : (
                                <>
                                  <MapPin className="w-3 h-3" /> Local Pickup
                                </>
                              )}
                            </span>
                            <span>·</span>
                            <span>{paymentMethodLabel(req.paymentMethod)}</span>
                            {formatApparelVariant(req.selectedMaterial, req.selectedSize) && (
                              <>
                                <span>·</span>
                                <span data-testid={`incoming-variant-${req.id}`}>
                                  {formatApparelVariant(req.selectedMaterial, req.selectedSize)}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <Button size="sm" variant={needsMyAction ? "default" : "outline"}>
                            <MessageSquare className="w-3.5 h-3.5 mr-1.5" />
                            Open Offer ({req.messageCount})
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            ) : (
              <Card>
                <CardContent className="py-10 text-center space-y-2">
                  <Inbox className="w-9 h-9 mx-auto text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">No incoming offers yet.</p>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        )}

        {/* TAB 4: OUTGOING OFFERS / ORDERS (BUYER) */}
        {isAuthenticated && (
          <TabsContent value="outgoing" className="space-y-4 mt-4">
            <div>
              <h2 className="text-lg font-semibold">My Offers</h2>
              <p className="text-xs text-muted-foreground">
                Track your offers and message sellers.
              </p>
            </div>

            {loadingOutgoing ? (
              <div className="space-y-3">
                {[1, 2].map((i) => (
                  <Skeleton key={i} className="h-24 w-full" />
                ))}
              </div>
            ) : outgoingRequests.length > 0 ? (
              <div className="space-y-3">
                {outgoingRequests.map((req) => {
                  const badge = requestStatusBadge(req.status);
                  const sellerCountered =
                    req.status === "countered" && req.lastOfferBy === "seller";
                  return (
                    <Card
                      key={req.id}
                      className={`cursor-pointer hover:border-primary/50 transition-colors ${
                        sellerCountered ? "border-blue-500/60" : ""
                      }`}
                      onClick={() => setActiveOfferId(req.id)}
                      data-testid={`outgoing-request-${req.id}`}
                    >
                      <CardContent className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-sm">{req.listingTitle}</span>
                            <Badge className={`text-[10px] ${badge.className}`}>{badge.label}</Badge>
                            {sellerCountered && (
                              <Badge className="text-[10px] bg-blue-600 text-white">
                                Counter Received
                              </Badge>
                            )}
                          </div>
                          <div className="text-xs text-muted-foreground flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-primary">
                              {formatCents(req.offerAmountCents)}
                              {req.fulfillmentMethod === "shipping" && req.shippingCostCents > 0
                                ? ` + ${formatCents(req.shippingCostCents)} ship`
                                : ""}
                            </span>
                            <span>·</span>
                            <span>Seller: {req.sellerName}</span>
                            <span>·</span>
                            <span className="inline-flex items-center gap-1">
                              {req.fulfillmentMethod === "shipping" ? (
                                <>
                                  <Truck className="w-3 h-3" /> Shipping
                                </>
                              ) : (
                                <>
                                  <MapPin className="w-3 h-3" /> Local Pickup
                                </>
                              )}
                            </span>
                            <span>·</span>
                            <span>{paymentMethodLabel(req.paymentMethod)}</span>
                            {formatApparelVariant(req.selectedMaterial, req.selectedSize) && (
                              <>
                                <span>·</span>
                                <span data-testid={`outgoing-variant-${req.id}`}>
                                  {formatApparelVariant(req.selectedMaterial, req.selectedSize)}
                                </span>
                              </>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs text-muted-foreground hidden md:flex items-center gap-1">
                            <Clock className="w-3 h-3" />
                            {req.createdAt ? new Date(req.createdAt).toLocaleDateString() : ""}
                          </span>
                          <Button size="sm" variant={sellerCountered ? "default" : "outline"}>
                            <MessageSquare className="w-3.5 h-3.5 mr-1.5" />
                            {sellerCountered ? "Respond" : "View & Message"} ({req.messageCount})
                          </Button>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            ) : (
              <Card>
                <CardContent className="py-10 text-center space-y-2">
                  <Send className="w-9 h-9 mx-auto text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">No offers submitted yet.</p>
                </CardContent>
              </Card>
            )}
          </TabsContent>
        )}
      </Tabs>

      {/* OFFER / ORDER DETAIL + MESSAGE THREAD MODAL */}
      <MarketplaceOfferModal
        request={activeOffer}
        currentUserId={user?.id ?? null}
        isAdmin={isAdmin}
        onClose={() => setActiveOfferId(null)}
        onRefresh={invalidateMarketplaceQueries}
      />

      {/* LISTING DETAIL & BUY NOW / MAKE OFFER MODAL */}
      <Dialog
        open={!!selectedListing}
        onOpenChange={(open) => {
          if (!open) setSelectedListingId(null);
        }}
      >
        {selectedListing && (
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <div className="flex items-center gap-2 flex-wrap">
                <Badge className={`text-xs ${statusBadgeConfig(selectedListing.status).className}`}>
                  {statusBadgeConfig(selectedListing.status).label}
                </Badge>
                <Badge variant="secondary" className="text-xs">
                  {selectedListing.category}
                </Badge>
                {selectedListing.condition && (
                  <Badge variant="outline" className="text-xs">
                    {selectedListing.condition}
                  </Badge>
                )}
                <ListingApparelSummary listing={selectedListing} compact />
                {selectedListing.acceptsOffers && (
                  <Badge variant="outline" className="text-xs border-primary/40 text-primary">
                    OBO
                  </Badge>
                )}
              </div>
              <DialogTitle className="text-xl pt-1" data-testid="detail-listing-title">
                {selectedListing.title}
              </DialogTitle>
              <DialogDescription className="flex items-center justify-between flex-wrap gap-2">
                <span className="text-xl font-bold text-primary">
                  {formatListingPrice(selectedListing.priceCents)}
                </span>
                <span className="text-xs text-muted-foreground">
                  Posted by <strong className="text-foreground">{selectedListing.sellerName}</strong>
                  {selectedListing.createdAt &&
                    ` on ${new Date(selectedListing.createdAt).toLocaleDateString()}`}
                </span>
              </DialogDescription>
            </DialogHeader>

            <div className="space-y-4">
              <div className="rounded-md overflow-hidden border">
                <ListingThumbnail
                  imageUrl={selectedListing.imageUrl}
                  title={selectedListing.title}
                  category={selectedListing.category}
                  className="aspect-[16/10]"
                />
              </div>

              {(selectedListing.discBrand ||
                selectedListing.discMoldPlastic ||
                selectedListing.discWeightGrams) && (
                <div className="grid grid-cols-3 gap-2 p-3 rounded-md bg-muted/40 border text-xs">
                  <div>
                    <div className="text-muted-foreground uppercase tracking-wider text-[10px]">
                      Brand
                    </div>
                    <div className="font-semibold mt-0.5">{selectedListing.discBrand || "—"}</div>
                  </div>
                  <div>
                    <div className="text-muted-foreground uppercase tracking-wider text-[10px]">
                      Mold / Plastic
                    </div>
                    <div className="font-semibold mt-0.5">
                      {selectedListing.discMoldPlastic || "—"}
                    </div>
                  </div>
                  <div>
                    <div className="text-muted-foreground uppercase tracking-wider text-[10px]">
                      Weight
                    </div>
                    <div className="font-semibold mt-0.5">
                      {selectedListing.discWeightGrams ? `${selectedListing.discWeightGrams}g` : "—"}
                    </div>
                  </div>
                </div>
              )}

              {isClubShirtInventoryListing(selectedListing) && (
                <ListingApparelSummary listing={selectedListing} />
              )}
              {selectedListing.category === "Apparel" &&
                !isClubShirtInventoryListing(selectedListing) &&
                (selectedListing.apparelSize || selectedListing.apparelMaterial) && (
                  <div className="grid grid-cols-2 gap-2 p-3 rounded-md bg-muted/40 border text-xs" data-testid="detail-apparel-meta">
                    <div>
                      <div className="text-muted-foreground uppercase tracking-wider text-[10px]">Size</div>
                      <div className="font-semibold mt-0.5">{selectedListing.apparelSize || "—"}</div>
                    </div>
                    <div>
                      <div className="text-muted-foreground uppercase tracking-wider text-[10px]">Material</div>
                      <div className="font-semibold mt-0.5">{selectedListing.apparelMaterial || "—"}</div>
                    </div>
                  </div>
                )}

              <div>
                <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-1">
                  Description
                </h4>
                <p className="text-sm whitespace-pre-wrap leading-relaxed">
                  {selectedListing.description}
                </p>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                {/* Fulfillment Box */}
                <div className="p-3 rounded-md border bg-card space-y-2">
                  <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <Truck className="w-3.5 h-3.5 text-primary" />
                    Fulfillment
                  </div>
                  <div className="space-y-1.5 text-xs">
                    {selectedListing.allowShipping && (
                      <div className="flex items-start gap-1.5">
                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-medium">
                            {selectedListing.shippingCostCents === 0
                              ? "Free shipping"
                              : selectedListing.shippingCostCents != null
                                ? `Shipping: +${formatCents(selectedListing.shippingCostCents)}`
                                : "Buyer pays shipping"}
                          </span>
                        </div>
                      </div>
                    )}
                    {selectedListing.allowPickup && (
                      <div className="flex items-start gap-1.5">
                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                        <div>
                          <span className="font-medium">Local pickup</span>
                          {selectedListing.pickupLocation && (
                            <div className="text-muted-foreground">
                              {selectedListing.pickupLocation}
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* P2P Payments Box */}
                <div className="p-3 rounded-md border bg-card space-y-1.5">
                  <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                    <Handshake className="w-3.5 h-3.5 text-primary" />
                    Payment
                  </div>
                  <div className="space-y-1 text-xs">
                    {selectedListing.acceptsVenmo && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 truncate">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span className="truncate">
                            Venmo: <strong>{selectedListing.venmoHandle}</strong>
                          </span>
                        </span>
                        {selectedListing.venmoHandle && (
                          <div className="flex items-center gap-1 shrink-0">
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="h-6 px-1.5"
                              onClick={() => copyToClipboard(selectedListing.venmoHandle!, "Venmo")}
                            >
                              <Copy className="w-3 h-3" />
                            </Button>
                            <a
                              href={buildVenmoUrl(selectedListing.venmoHandle)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-primary hover:underline"
                            >
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        )}
                      </div>
                    )}
                    {selectedListing.acceptsCashApp && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 truncate">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span className="truncate">
                            Cash App: <strong>{selectedListing.cashAppTag}</strong>
                          </span>
                        </span>
                        {selectedListing.cashAppTag && (
                          <div className="flex items-center gap-1 shrink-0">
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="h-6 px-1.5"
                              onClick={() => copyToClipboard(selectedListing.cashAppTag!, "Cash App")}
                            >
                              <Copy className="w-3 h-3" />
                            </Button>
                            <a
                              href={buildCashAppUrl(selectedListing.cashAppTag)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-primary hover:underline"
                            >
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          </div>
                        )}
                      </div>
                    )}
                    {selectedListing.acceptsPaypal && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 truncate">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span className="truncate">
                            PayPal: <strong>{selectedListing.paypalHandle}</strong>
                          </span>
                        </span>
                        {selectedListing.paypalHandle && (
                          <div className="flex items-center gap-1 shrink-0">
                            <Button
                              type="button"
                              size="sm"
                              variant="ghost"
                              className="h-6 px-1.5"
                              onClick={() => copyToClipboard(selectedListing.paypalHandle!, "PayPal")}
                            >
                              <Copy className="w-3 h-3" />
                            </Button>
                            {buildPaypalUrl(selectedListing.paypalHandle) && (
                              <a
                                href={buildPaypalUrl(selectedListing.paypalHandle)!}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="text-primary hover:underline"
                              >
                                <ExternalLink className="w-3 h-3" />
                              </a>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                    {selectedListing.acceptsZelle && (
                      <div className="flex items-center justify-between gap-2">
                        <span className="flex items-center gap-1.5 truncate">
                          <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span className="truncate">
                            Zelle: <strong>{selectedListing.zelleInfo}</strong>
                          </span>
                        </span>
                        {selectedListing.zelleInfo && (
                          <Button
                            type="button"
                            size="sm"
                            variant="ghost"
                            className="h-6 px-1.5 shrink-0"
                            onClick={() => copyToClipboard(selectedListing.zelleInfo!, "Zelle")}
                          >
                            <Copy className="w-3 h-3" />
                          </Button>
                        )}
                      </div>
                    )}
                    {selectedListing.acceptsInPerson && (
                      <div className="flex items-center gap-1.5">
                        <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                        <span>Cash / in-person</span>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Owner / Admin Management Controls */}
              {canManageListing(selectedListing) && (
                <div className="p-3 rounded-md border border-primary/30 bg-primary/5 space-y-2.5">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <span className="text-xs font-semibold flex items-center gap-1.5 text-primary">
                      {selectedListing.sellerId !== user?.id && isAdmin ? (
                        <>
                          <Shield className="w-3.5 h-3.5" />
                          Admin Moderation
                        </>
                      ) : (
                        "Manage Your Listing"
                      )}
                    </span>
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {MARKETPLACE_STATUSES.map((s) => (
                        <Button
                          key={s}
                          type="button"
                          size="sm"
                          variant={selectedListing.status === s ? "default" : "outline"}
                          className="h-7 text-xs capitalize"
                          onClick={() =>
                            updateListingMutation.mutate({
                              id: selectedListing.id,
                              data: { status: s },
                            })
                          }
                          disabled={updateListingMutation.isPending}
                        >
                          {s}
                        </Button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-1">
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        const target = selectedListing;
                        setSelectedListingId(null);
                        openEditModal(target);
                      }}
                    >
                      <Pencil className="w-3.5 h-3.5 mr-1.5" />
                      Edit Details
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      variant="destructive"
                      onClick={() => setDeleteTarget(selectedListing)}
                    >
                      <Trash2 className="w-3.5 h-3.5 mr-1.5" />
                      Delete Listing
                    </Button>
                  </div>
                </div>
              )}

              {/* Buyer Buy Now / Make an Offer Flow */}
              {selectedListing.sellerId !== user?.id && (
                <div className="pt-2 border-t border-border">
                  {selectedListing.status === "sold" ? (
                    <div className="text-center py-3 text-sm text-muted-foreground bg-muted/40 rounded-md">
                      Marked as <strong>Sold</strong>.
                    </div>
                  ) : isClubShirtInventoryListing(selectedListing) &&
                    inventoryTotalQuantity(selectedListing.variantOptions) <= 0 ? (
                    <div className="text-center py-3 text-sm text-muted-foreground bg-muted/40 rounded-md" data-testid="detail-out-of-stock">
                      This item is currently <strong>Out of Stock</strong>.
                    </div>
                  ) : !isAuthenticated ? (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-primary/5 border border-primary/20 rounded-md p-3.5">
                      <div className="text-xs text-muted-foreground">
                        {selectedListing.priceCents == null
                          ? "Log in to make an offer."
                          : "Log in to buy or make an offer."}
                      </div>
                      <Link href="/login">
                        <Button size="sm" data-testid="button-login-to-buy">
                          Log in
                        </Button>
                      </Link>
                    </div>
                  ) : !showOfferForm ? (
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-primary/5 border border-primary/20 rounded-md p-3.5">
                      <div className="text-xs text-muted-foreground">
                        {selectedListing.priceCents == null
                          ? `This listing has no set price. Make an offer to ${selectedListing.sellerName}.`
                          : `Direct P2P purchase with ${selectedListing.sellerName}.`}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        {selectedListing.priceCents == null ? (
                          <Button
                            onClick={() => {
                              setReqType("offer");
                              setShowOfferForm(true);
                            }}
                            data-testid="button-open-make-offer"
                          >
                            <ArrowLeftRight className="w-4 h-4 mr-1.5" />
                            Make an Offer
                          </Button>
                        ) : (
                          <>
                            {selectedListing.acceptsOffers && (
                              <Button
                                variant="outline"
                                onClick={() => {
                                  setReqType("offer");
                                  setShowOfferForm(true);
                                }}
                                data-testid="button-open-make-offer"
                              >
                                <ArrowLeftRight className="w-4 h-4 mr-1.5" />
                                Make offer
                              </Button>
                            )}
                            <Button
                              onClick={() => {
                                setReqType("buy_now");
                                setShowOfferForm(true);
                              }}
                              data-testid="button-open-buy-now"
                            >
                              <Handshake className="w-4 h-4 mr-1.5" />
                              Buy ({formatCents(selectedListing.priceCents)})
                            </Button>
                          </>
                        )}
                      </div>
                    </div>
                  ) : (
                    <form
                      onSubmit={handleSubmitOfferOrOrder}
                      className="space-y-3 p-4 rounded-md border bg-muted/20"
                      data-testid="form-buy-or-offer"
                    >
                      <div className="flex items-center justify-between">
                        <h4 className="font-semibold text-sm">
                          {reqType === "offer" ? "Make an Offer" : "Buy now"}
                        </h4>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => setShowOfferForm(false)}
                        >
                          Cancel
                        </Button>
                      </div>

                      {selectedListing.priceCents != null && selectedListing.acceptsOffers && (
                        <div className="grid grid-cols-2 gap-2">
                          <Button
                            type="button"
                            size="sm"
                            variant={reqType === "buy_now" ? "default" : "outline"}
                            onClick={() => setReqType("buy_now")}
                            data-testid="toggle-buy-now"
                          >
                            Buy ({formatCents(selectedListing.priceCents)})
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant={reqType === "offer" ? "default" : "outline"}
                            onClick={() => setReqType("offer")}
                            data-testid="toggle-make-offer"
                          >
                            Make offer
                          </Button>
                        </div>
                      )}

                      {selectedListing.priceCents == null && (
                        <p className="text-xs text-muted-foreground">
                          This listing has no set price. Enter your offer amount below.
                        </p>
                      )}

                      {isClubShirtInventoryListing(selectedListing) && (
                        <MarketplaceVariantSelector
                          options={selectedListing.variantOptions}
                          material={reqMaterial}
                          size={reqSize}
                          onMaterialChange={setReqMaterial}
                          onSizeChange={setReqSize}
                        />
                      )}

                      {reqType === "offer" && (
                        <div className="space-y-1.5">
                          <Label htmlFor="req-offer-amount">Offer ($) *</Label>
                          <Input
                            id="req-offer-amount"
                            type="number"
                            step="0.01"
                            min="0"
                            value={reqOfferDollars}
                            onChange={(e) => setReqOfferDollars(e.target.value)}
                            placeholder="0.00"
                            required
                            data-testid="input-req-offer-amount"
                          />
                        </div>
                      )}

                      {/* Fulfillment Selection */}
                      <div className="space-y-1.5">
                        <Label>Fulfillment *</Label>
                        <div className="grid grid-cols-2 gap-2">
                          {selectedListing.allowPickup && (
                            <Button
                              type="button"
                              size="sm"
                              variant={reqFulfillment === "pickup" ? "default" : "outline"}
                              onClick={() => setReqFulfillment("pickup")}
                              data-testid="select-fulfillment-pickup"
                            >
                              <MapPin className="w-3.5 h-3.5 mr-1.5" />
                              Local pickup
                            </Button>
                          )}
                          {selectedListing.allowShipping && (
                            <Button
                              type="button"
                              size="sm"
                              variant={reqFulfillment === "shipping" ? "default" : "outline"}
                              onClick={() => setReqFulfillment("shipping")}
                              data-testid="select-fulfillment-shipping"
                            >
                              <Truck className="w-3.5 h-3.5 mr-1.5" />
                              {shippingLabel(selectedListing.shippingCostCents)}
                            </Button>
                          )}
                        </div>
                      </div>

                      {reqFulfillment === "shipping" && (
                        <div className="p-3 rounded-md border bg-background space-y-2.5">
                          <div className="text-xs font-medium text-muted-foreground">
                            Shipping address (private)
                          </div>
                          <div className="space-y-1">
                            <Label htmlFor="req-ship-name" className="text-xs">
                              Full name *
                            </Label>
                            <Input
                              id="req-ship-name"
                              value={reqShippingName}
                              onChange={(e) => setReqShippingName(e.target.value)}
                              placeholder="Full name"
                              required
                              data-testid="input-shipping-name"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label htmlFor="req-ship-addr" className="text-xs">
                              Mailing address *
                            </Label>
                            <Textarea
                              id="req-ship-addr"
                              value={reqShippingAddress}
                              onChange={(e) => setReqShippingAddress(e.target.value)}
                              placeholder="Street address, city, state, ZIP"
                              rows={2}
                              required
                              data-testid="input-shipping-address"
                            />
                          </div>
                        </div>
                      )}

                      <div className="space-y-1.5">
                        <Label htmlFor="req-payment">Payment method *</Label>
                        <Select
                          value={reqPaymentMethod}
                          onValueChange={(v) => setReqPaymentMethod(v as MarketplacePaymentMethod)}
                        >
                          <SelectTrigger id="req-payment" data-testid="select-req-payment">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            {selectedListing.acceptsVenmo && (
                              <SelectItem value="venmo">
                                Venmo ({selectedListing.venmoHandle})
                              </SelectItem>
                            )}
                            {selectedListing.acceptsCashApp && (
                              <SelectItem value="cash_app">
                                Cash App ({selectedListing.cashAppTag})
                              </SelectItem>
                            )}
                            {selectedListing.acceptsPaypal && (
                              <SelectItem value="paypal">
                                PayPal ({selectedListing.paypalHandle})
                              </SelectItem>
                            )}
                            {selectedListing.acceptsZelle && (
                              <SelectItem value="zelle">
                                Zelle ({selectedListing.zelleInfo})
                              </SelectItem>
                            )}
                            {selectedListing.acceptsInPerson && (
                              <SelectItem value="in_person">Cash / in-person</SelectItem>
                            )}
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="grid sm:grid-cols-2 gap-3">
                        <div className="space-y-1.5">
                          <Label htmlFor="req-name">Name *</Label>
                          <Input
                            id="req-name"
                            value={reqBuyerName}
                            onChange={(e) => setReqBuyerName(e.target.value)}
                            required
                            data-testid="input-req-name"
                          />
                        </div>
                        <div className="space-y-1.5">
                          <Label htmlFor="req-email">Email *</Label>
                          <Input
                            id="req-email"
                            type="email"
                            value={reqBuyerEmail}
                            onChange={(e) => setReqBuyerEmail(e.target.value)}
                            required
                            data-testid="input-req-email"
                          />
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="req-phone">Phone (optional)</Label>
                        <Input
                          id="req-phone"
                          value={reqBuyerPhone}
                          onChange={(e) => setReqBuyerPhone(e.target.value)}
                          placeholder="Phone number"
                          data-testid="input-req-phone"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <Label htmlFor="req-message">Note (optional)</Label>
                        <Textarea
                          id="req-message"
                          value={reqMessage}
                          onChange={(e) => setReqMessage(e.target.value)}
                          placeholder="Add a note (optional)"
                          rows={2}
                          data-testid="input-req-message"
                        />
                      </div>

                      <Button
                        type="submit"
                        className="w-full"
                        disabled={createRequestMutation.isPending}
                        data-testid="button-submit-request"
                      >
                        {createRequestMutation.isPending
                          ? "Sending..."
                          : reqType === "offer"
                            ? "Send offer"
                            : "Submit order"}
                      </Button>
                    </form>
                  )}
                </div>
              )}
            </div>
          </DialogContent>
        )}
      </Dialog>

      {/* POST / EDIT LISTING DIALOG */}
      <Dialog
        open={listingFormOpen}
        onOpenChange={(open) => {
          setListingFormOpen(open);
          if (!open) setEditingListing(null);
        }}
      >
        <DialogContent className="max-w-xl max-h-[90vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editingListing ? "Edit listing" : "Post an item"}</DialogTitle>
            <DialogDescription>
              List gear for local pickup or shipping.
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSubmitListing} className="space-y-4" data-testid="form-marketplace-listing">
            <div className="space-y-1.5">
              <Label htmlFor="listing-title">Title *</Label>
              <Input
                id="listing-title"
                value={formState.title}
                onChange={(e) => setFormState((p) => ({ ...p, title: e.target.value }))}
                placeholder="Item title"
                required
                data-testid="input-listing-title"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="listing-price">Price ($)</Label>
                <Input
                  id="listing-price"
                  type="number"
                  step="0.01"
                  min="0"
                  max="10000"
                  value={formState.priceDollars}
                  onChange={(e) => {
                    const priceDollars = e.target.value;
                    setFormState((p) => ({
                      ...p,
                      priceDollars,
                      acceptsOffers: priceDollars.trim() === "" ? true : p.acceptsOffers,
                    }));
                  }}
                  placeholder="0.00"
                  data-testid="input-listing-price"
                />
                <p className="text-[11px] text-muted-foreground">
                  Leave blank to let buyers make an offer.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label htmlFor="listing-category">Category *</Label>
                <Select
                  value={formState.category}
                  onValueChange={(v) => setFormState((p) => ({ ...p, category: v as MarketplaceCategory }))}
                >
                  <SelectTrigger id="listing-category" data-testid="select-listing-category">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {MARKETPLACE_CATEGORIES.map((cat) => (
                      <SelectItem key={cat} value={cat}>
                        {cat}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="listing-condition">Condition</Label>
              <Select
                value={formState.condition || undefined}
                onValueChange={(v) =>
                  setFormState((p) => ({
                    ...p,
                    condition: v === "__none__" ? "" : (v as MarketplaceCondition),
                  }))
                }
              >
                <SelectTrigger id="listing-condition" data-testid="select-listing-condition">
                  <SelectValue placeholder="Select condition (optional)" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="__none__">Not specified</SelectItem>
                  {MARKETPLACE_CONDITIONS.map((cond) => (
                    <SelectItem key={cond} value={cond}>
                      {cond}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center space-x-2">
              <Checkbox
                id="accepts-offers"
                checked={formState.priceDollars.trim() === "" ? true : formState.acceptsOffers}
                disabled={formState.priceDollars.trim() === ""}
                onCheckedChange={(checked) =>
                  setFormState((p) => ({ ...p, acceptsOffers: !!checked }))
                }
                data-testid="checkbox-accepts-offers"
              />
              <Label htmlFor="accepts-offers" className="text-sm font-normal cursor-pointer">
                Accept offers (OBO)
              </Label>
            </div>
            {formState.priceDollars.trim() === "" && (
              <p className="text-[11px] text-muted-foreground -mt-2">
                Offers are required when no price is set.
              </p>
            )}

            {formState.category === "Apparel" && (
              <div className="p-3 rounded-md border bg-muted/30 space-y-3" data-testid="apparel-listing-fields">
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <Shirt className="w-3.5 h-3.5 text-primary" />
                  Apparel details
                </div>
                {isAdmin && (
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-1">
                      <Label htmlFor="sync-shirt-inventory" className="text-sm font-normal cursor-pointer">
                        Sync sizes & materials from Admin Shirt Inventory
                      </Label>
                      <p className="text-[11px] text-muted-foreground">
                        Buyers will choose their material and size at checkout or when making an offer.
                      </p>
                    </div>
                    <Switch
                      id="sync-shirt-inventory"
                      checked={formState.syncShirtInventory}
                      onCheckedChange={(checked) =>
                        setFormState((p) => ({ ...p, syncShirtInventory: !!checked }))
                      }
                      data-testid="switch-sync-shirt-inventory"
                    />
                  </div>
                )}
                {formState.syncShirtInventory && isAdmin ? (
                  <div className="space-y-2">
                    <p className="text-[11px] text-muted-foreground">
                      Live in-stock Material × Size counts from Admin Shirt Inventory:
                    </p>
                    <InventoryStockSummary options={availableShirtInventory} />
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <ApparelSizeSelector
                      size={formState.apparelSize}
                      customSize={formState.apparelCustomSize}
                      onSizeChange={(value) => setFormState((p) => ({ ...p, apparelSize: value }))}
                      onCustomSizeChange={(value) =>
                        setFormState((p) => ({ ...p, apparelCustomSize: value }))
                      }
                    />
                    <div className="space-y-1.5">
                      <Label htmlFor="apparel-material">Material (optional)</Label>
                      <Input
                        id="apparel-material"
                        value={formState.apparelMaterial}
                        onChange={(e) =>
                          setFormState((p) => ({ ...p, apparelMaterial: e.target.value }))
                        }
                        placeholder="Cotton, Dry-Fit, etc."
                        maxLength={80}
                        data-testid="input-apparel-material"
                      />
                    </div>
                  </div>
                )}
              </div>
            )}

            {formState.category === "Discs" && (
              <div className="p-3 rounded-md border bg-muted/30 space-y-2.5">
                <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground flex items-center gap-1.5">
                  <Disc className="w-3.5 h-3.5 text-primary" />
                  Disc details (optional)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <div className="space-y-1">
                    <Label htmlFor="disc-brand" className="text-xs">
                      Brand
                    </Label>
                    <Input
                      id="disc-brand"
                      value={formState.discBrand}
                      onChange={(e) => setFormState((p) => ({ ...p, discBrand: e.target.value }))}
                      placeholder="Brand"
                      data-testid="input-disc-brand"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="disc-mold" className="text-xs">
                      Mold / Plastic
                    </Label>
                    <Input
                      id="disc-mold"
                      value={formState.discMoldPlastic}
                      onChange={(e) =>
                        setFormState((p) => ({ ...p, discMoldPlastic: e.target.value }))
                      }
                      placeholder="Mold and plastic"
                      data-testid="input-disc-mold"
                    />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor="disc-weight" className="text-xs">
                      Weight (g)
                    </Label>
                    <Input
                      id="disc-weight"
                      type="number"
                      min="50"
                      max="250"
                      value={formState.discWeightGrams}
                      onChange={(e) =>
                        setFormState((p) => ({ ...p, discWeightGrams: e.target.value }))
                      }
                      placeholder="Weight in grams"
                      data-testid="input-disc-weight"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-1.5">
              <Label htmlFor="listing-description">Description *</Label>
              <Textarea
                id="listing-description"
                value={formState.description}
                onChange={(e) => setFormState((p) => ({ ...p, description: e.target.value }))}
                placeholder="Describe the item"
                rows={3}
                required
                data-testid="input-listing-description"
              />
            </div>

            {/* Photo Upload or URL */}
            <div className="space-y-2">
              <Label>Photo (optional)</Label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handleImageFileUpload}
                  className="hidden"
                />
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={uploadingImage}
                  data-testid="button-upload-photo"
                >
                  <Upload className="w-4 h-4 mr-1.5" />
                  {uploadingImage ? "Uploading..." : "Upload"}
                </Button>
                <span className="text-xs text-muted-foreground">or paste URL</span>
              </div>
              <div className="flex gap-2">
                <Input
                  value={formState.imageUrl}
                  onChange={(e) => setFormState((p) => ({ ...p, imageUrl: e.target.value }))}
                  placeholder="Image URL"
                  data-testid="input-listing-image-url"
                />
                {formState.imageUrl && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    onClick={() => setFormState((p) => ({ ...p, imageUrl: "" }))}
                  >
                    <X className="w-4 h-4" />
                  </Button>
                )}
              </div>
              {formState.imageUrl && (
                <img
                  src={formState.imageUrl}
                  alt="Listing preview"
                  className="h-28 w-40 object-cover rounded-md border"
                />
              )}
            </div>

            {/* Fulfillment Options */}
            <div className="p-3.5 rounded-md border bg-muted/20 space-y-3">
              <Label className="text-sm font-semibold">Fulfillment *</Label>

              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="allow-pickup"
                    checked={formState.allowPickup}
                    onCheckedChange={(checked) =>
                      setFormState((p) => ({ ...p, allowPickup: !!checked }))
                    }
                    data-testid="checkbox-allow-pickup"
                  />
                  <Label htmlFor="allow-pickup" className="text-sm font-normal cursor-pointer">
                    Local pickup
                  </Label>
                </div>
                {formState.allowPickup && (
                  <Input
                    value={formState.pickupLocation}
                    onChange={(e) => setFormState((p) => ({ ...p, pickupLocation: e.target.value }))}
                    placeholder="Pickup location"
                    className="ml-6 max-w-md"
                    data-testid="input-listing-pickup"
                  />
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="allow-shipping"
                    checked={formState.allowShipping}
                    onCheckedChange={(checked) =>
                      setFormState((p) => ({ ...p, allowShipping: !!checked }))
                    }
                    data-testid="checkbox-allow-shipping"
                  />
                  <Label htmlFor="allow-shipping" className="text-sm font-normal cursor-pointer">
                    Shipping
                  </Label>
                </div>
                {formState.allowShipping && (
                  <Input
                    type="number"
                    step="0.01"
                    min="0"
                    value={formState.shippingCostDollars}
                    onChange={(e) =>
                      setFormState((p) => ({ ...p, shippingCostDollars: e.target.value }))
                    }
                    placeholder="Shipping cost in dollars"
                    className="ml-6 max-w-xs"
                    data-testid="input-shipping-cost"
                  />
                )}
              </div>
            </div>

            {/* Expanded P2P Payment Methods */}
            <div className="p-3.5 rounded-md border bg-muted/20 space-y-3">
              <Label className="text-sm font-semibold">Payment methods *</Label>

              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="pay-venmo"
                    checked={formState.acceptsVenmo}
                    onCheckedChange={(checked) =>
                      setFormState((p) => ({ ...p, acceptsVenmo: !!checked }))
                    }
                    data-testid="checkbox-venmo"
                  />
                  <Label htmlFor="pay-venmo" className="text-sm font-normal cursor-pointer">
                    Venmo
                  </Label>
                </div>
                {formState.acceptsVenmo && (
                  <Input
                    value={formState.venmoHandle}
                    onChange={(e) => setFormState((p) => ({ ...p, venmoHandle: e.target.value }))}
                    placeholder="Username"
                    className="ml-6 max-w-xs"
                    data-testid="input-venmo-handle"
                  />
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="pay-cashapp"
                    checked={formState.acceptsCashApp}
                    onCheckedChange={(checked) =>
                      setFormState((p) => ({ ...p, acceptsCashApp: !!checked }))
                    }
                    data-testid="checkbox-cashapp"
                  />
                  <Label htmlFor="pay-cashapp" className="text-sm font-normal cursor-pointer">
                    Cash App
                  </Label>
                </div>
                {formState.acceptsCashApp && (
                  <Input
                    value={formState.cashAppTag}
                    onChange={(e) => setFormState((p) => ({ ...p, cashAppTag: e.target.value }))}
                    placeholder="Cashtag"
                    className="ml-6 max-w-xs"
                    data-testid="input-cashapp-tag"
                  />
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="pay-paypal"
                    checked={formState.acceptsPaypal}
                    onCheckedChange={(checked) =>
                      setFormState((p) => ({ ...p, acceptsPaypal: !!checked }))
                    }
                    data-testid="checkbox-paypal"
                  />
                  <Label htmlFor="pay-paypal" className="text-sm font-normal cursor-pointer">
                    PayPal
                  </Label>
                </div>
                {formState.acceptsPaypal && (
                  <Input
                    value={formState.paypalHandle}
                    onChange={(e) => setFormState((p) => ({ ...p, paypalHandle: e.target.value }))}
                    placeholder="PayPal link or email"
                    className="ml-6 max-w-xs"
                    data-testid="input-paypal-handle"
                  />
                )}
              </div>

              <div className="space-y-2">
                <div className="flex items-center space-x-2">
                  <Checkbox
                    id="pay-zelle"
                    checked={formState.acceptsZelle}
                    onCheckedChange={(checked) =>
                      setFormState((p) => ({ ...p, acceptsZelle: !!checked }))
                    }
                    data-testid="checkbox-zelle"
                  />
                  <Label htmlFor="pay-zelle" className="text-sm font-normal cursor-pointer">
                    Zelle
                  </Label>
                </div>
                {formState.acceptsZelle && (
                  <Input
                    value={formState.zelleInfo}
                    onChange={(e) => setFormState((p) => ({ ...p, zelleInfo: e.target.value }))}
                    placeholder="Email or phone number"
                    className="ml-6 max-w-xs"
                    data-testid="input-zelle-info"
                  />
                )}
              </div>

              <div className="flex items-center space-x-2">
                <Checkbox
                  id="pay-in-person"
                  checked={formState.acceptsInPerson}
                  onCheckedChange={(checked) =>
                    setFormState((p) => ({ ...p, acceptsInPerson: !!checked }))
                  }
                  data-testid="checkbox-in-person"
                />
                <Label htmlFor="pay-in-person" className="text-sm font-normal cursor-pointer">
                  Cash / in-person
                </Label>
              </div>
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setListingFormOpen(false)}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={createListingMutation.isPending || updateListingMutation.isPending}
                data-testid="button-save-listing"
              >
                {editingListing
                  ? updateListingMutation.isPending
                    ? "Saving..."
                    : "Save"
                  : createListingMutation.isPending
                    ? "Posting..."
                    : "Post item"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* DELETE CONFIRMATION DIALOG */}
      <AlertDialog
        open={!!deleteTarget}
        onOpenChange={(open) => {
          if (!open) setDeleteTarget(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete listing?</AlertDialogTitle>
            <AlertDialogDescription>
              Permanently delete "{deleteTarget?.title}" and its offers?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => deleteTarget && deleteListingMutation.mutate(deleteTarget.id)}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
