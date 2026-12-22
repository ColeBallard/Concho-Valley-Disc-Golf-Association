import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { apiRequest, queryClient } from "@/lib/queryClient";
import { useToast } from "@/hooks/use-toast";
import type {
  MarketplaceRequestWithListing,
  MarketplaceRequestMessageWithSender,
} from "@shared/schema";
import { formatApparelVariant } from "@/components/marketplace-variant-selector";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Check,
  XCircle,
  CheckCircle2,
  Copy,
  ExternalLink,
  Mail,
  Phone,
  MapPin,
  Truck,
  Send,
  MessageSquare,
  ArrowLeftRight,
  RotateCcw,
  Lock,
  DollarSign,
} from "lucide-react";

export function formatCents(cents: number): string {
  if (cents === 0) return "Free";
  return `$${(cents / 100).toFixed(2)}`;
}

export function formatListingPrice(cents: number | null | undefined): string {
  if (cents == null) return "Make an offer";
  return formatCents(cents);
}

export function paymentMethodLabel(method: string): string {
  switch (method) {
    case "in_person":
      return "Cash / In-Person";
    case "venmo":
      return "Venmo";
    case "cash_app":
      return "Cash App";
    case "paypal":
      return "PayPal";
    case "zelle":
      return "Zelle";
    default:
      return method;
  }
}

export function buildVenmoUrl(handle: string): string {
  const clean = handle.trim().replace(/^@/, "");
  return `https://venmo.com/${encodeURIComponent(clean)}`;
}

export function buildCashAppUrl(tag: string): string {
  const clean = tag.trim().replace(/^\$/, "");
  return `https://cash.app/$${encodeURIComponent(clean)}`;
}

export function buildPaypalUrl(handle: string): string | null {
  const trimmed = handle.trim();
  if (!trimmed) return null;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (/^paypal\.me\//i.test(trimmed)) return `https://${trimmed}`;
  if (!trimmed.includes("@") && !trimmed.includes(" ")) {
    return `https://paypal.me/${encodeURIComponent(trimmed)}`;
  }
  return null;
}

export function requestStatusBadge(status: string): { label: string; className: string } {
  switch (status) {
    case "accepted":
      return { label: "Accepted", className: "bg-emerald-600 text-white border-emerald-700" };
    case "countered":
      return { label: "Countered", className: "bg-blue-600 text-white border-blue-700" };
    case "declined":
      return { label: "Declined", className: "bg-destructive text-destructive-foreground" };
    case "withdrawn":
      return { label: "Withdrawn", className: "bg-muted text-muted-foreground border-border" };
    case "completed":
      return { label: "Completed", className: "bg-primary text-primary-foreground" };
    default:
      return { label: "Pending", className: "bg-amber-500 text-amber-950 border-amber-600" };
  }
}

interface MarketplaceOfferModalProps {
  request: MarketplaceRequestWithListing | null;
  currentUserId: number | null;
  isAdmin: boolean;
  onClose: () => void;
  onRefresh: () => void;
}

export function MarketplaceOfferModal({
  request,
  currentUserId,
  isAdmin,
  onClose,
  onRefresh,
}: MarketplaceOfferModalProps) {
  const { toast } = useToast();
  const [showCounterForm, setShowCounterForm] = useState(false);
  const [counterDollars, setCounterDollars] = useState("");
  const [counterNote, setCounterNote] = useState("");
  const [chatBody, setChatBody] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const requestId = request?.id ?? null;

  const { data: messages = [], isLoading: loadingMessages } = useQuery<
    MarketplaceRequestMessageWithSender[]
  >({
    queryKey: [`/api/marketplace/requests/${requestId}/messages`],
    enabled: !!requestId,
    refetchInterval: 8000,
  });

  useEffect(() => {
    setShowCounterForm(false);
    setCounterDollars(request ? (request.offerAmountCents / 100).toFixed(2) : "");
    setCounterNote("");
    setChatBody("");
  }, [requestId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length]);

  const actionMutation = useMutation({
    mutationFn: async (payload: {
      action: "accept" | "counter" | "decline" | "withdraw" | "complete" | "reopen";
      counterAmountCents?: number;
      note?: string;
    }) => {
      const res = await apiRequest("POST", `/api/marketplace/requests/${request!.id}/action`, payload);
      return res.json();
    },
    onSuccess: (_data, vars) => {
      onRefresh();
      queryClient.invalidateQueries({ queryKey: [`/api/marketplace/requests/${request!.id}/messages`] });
      setShowCounterForm(false);
      setCounterNote("");
      const inventoryLinked = request?.listingInventorySource === "club_shirt_inventory";
      const titles: Record<string, string> = {
        accept: inventoryLinked
          ? "Offer accepted — remaining inventory stays available"
          : "Offer accepted — listing marked Pending",
        counter: "Counter-offer sent",
        decline: "Offer declined",
        withdraw: "Offer withdrawn",
        complete: inventoryLinked
          ? "Order completed — inventory updated"
          : "Order completed — listing marked Sold",
        reopen: "Listing reopened to Available",
      };
      toast({ title: titles[vars.action] || "Updated" });
    },
    onError: (err: Error) => {
      toast({
        title: "Action failed",
        description: err.message.replace(/^\d+:\s*/, ""),
        variant: "destructive",
      });
    },
  });

  const sendMessageMutation = useMutation({
    mutationFn: async (body: string) => {
      const res = await apiRequest("POST", `/api/marketplace/requests/${request!.id}/messages`, { body });
      return res.json();
    },
    onSuccess: () => {
      setChatBody("");
      queryClient.invalidateQueries({ queryKey: [`/api/marketplace/requests/${request!.id}/messages`] });
      onRefresh();
    },
    onError: (err: Error) => {
      toast({
        title: "Could not send message",
        description: err.message.replace(/^\d+:\s*/, ""),
        variant: "destructive",
      });
    },
  });

  const copyValue = (val: string, label: string) => {
    navigator.clipboard.writeText(val);
    toast({ title: `Copied ${label}`, description: val });
  };

  if (!request) return null;

  const isSeller = currentUserId === request.sellerId;
  const isBuyer = currentUserId === request.buyerId;
  const badge = requestStatusBadge(request.status);
  const isNegotiating = request.status === "pending" || request.status === "countered";
  const sellerCanRespond = isNegotiating && request.lastOfferBy === "buyer" && (isSeller || isAdmin);
  const buyerCanRespond = isNegotiating && request.lastOfferBy === "seller" && (isBuyer || isAdmin);
  const totalCents =
    request.offerAmountCents +
    (request.fulfillmentMethod === "shipping" ? request.shippingCostCents : 0);

  const handleSendCounter = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(counterDollars);
    if (isNaN(parsed) || parsed < 0) {
      toast({
        title: "Invalid amount",
        description: "Enter a valid counter-offer price in dollars.",
        variant: "destructive",
      });
      return;
    }
    actionMutation.mutate({
      action: "counter",
      counterAmountCents: Math.round(parsed * 100),
      note: counterNote.trim() || undefined,
    });
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatBody.trim()) return;
    sendMessageMutation.mutate(chatBody.trim());
  };

  const paypalUrl = request.paypalHandle ? buildPaypalUrl(request.paypalHandle) : null;

  return (
    <Dialog open={!!request} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl max-h-[92vh] overflow-y-auto" data-testid="modal-offer-detail">
        <DialogHeader>
          <div className="flex items-center gap-2 flex-wrap">
            <Badge className={`text-xs ${badge.className}`}>{badge.label}</Badge>
            <Badge variant="outline" className="text-xs flex items-center gap-1">
              {request.fulfillmentMethod === "shipping" ? (
                <>
                  <Truck className="w-3 h-3" /> Shipping
                </>
              ) : (
                <>
                  <MapPin className="w-3 h-3" /> Local Pickup
                </>
              )}
            </Badge>
            <Badge variant="secondary" className="text-xs">
              {request.requestType === "offer" ? "Offer" : "Buy Now"}
            </Badge>
            {formatApparelVariant(request.selectedMaterial, request.selectedSize) && (
              <Badge variant="outline" className="text-xs" data-testid="badge-request-variant">
                {formatApparelVariant(request.selectedMaterial, request.selectedSize)}
              </Badge>
            )}
          </div>
          <DialogTitle className="text-lg pt-1">{request.listingTitle}</DialogTitle>
          <DialogDescription>
            {isSeller
              ? `From ${request.buyerName}`
              : `Seller: ${request.sellerName}`}{" "}
            · Payment: {paymentMethodLabel(request.paymentMethod)}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {formatApparelVariant(request.selectedMaterial, request.selectedSize) && (
            <div className="p-3 rounded-md border bg-muted/30 text-xs" data-testid="request-variant-summary">
              <div className="text-muted-foreground uppercase tracking-wider text-[10px]">
                Selected material & size
              </div>
              <div className="font-semibold text-sm mt-0.5">
                {formatApparelVariant(request.selectedMaterial, request.selectedSize)}
              </div>
            </div>
          )}

          {/* Price Summary */}
          <div className="grid grid-cols-3 gap-2 p-3 rounded-md bg-muted/40 border text-xs">
            <div>
              <div className="text-muted-foreground uppercase tracking-wider text-[10px]">
                Asking
              </div>
              <div className="font-semibold text-sm mt-0.5">
                {formatListingPrice(request.listingPriceCents)}
              </div>
            </div>
            <div>
              <div className="text-muted-foreground uppercase tracking-wider text-[10px]">
                {request.status === "accepted" || request.status === "completed"
                  ? "Agreed"
                  : request.status === "countered"
                    ? `Counter (${request.lastOfferBy === "seller" ? "Seller" : "Buyer"})`
                    : "Offer"}
              </div>
              <div className="font-bold text-sm text-primary mt-0.5" data-testid="text-offer-amount">
                {formatCents(request.offerAmountCents)}
              </div>
            </div>
            <div>
              <div className="text-muted-foreground uppercase tracking-wider text-[10px]">
                Total
              </div>
              <div className="font-bold text-sm mt-0.5">
                {formatCents(totalCents)}
                {request.fulfillmentMethod === "shipping" &&
                  request.shippingCostCents === 0 &&
                  request.listingShippingCostCents === null && (
                    <span className="text-[10px] font-normal text-muted-foreground block">
                      + shipping TBD
                    </span>
                  )}
              </div>
            </div>
          </div>

          {/* Fulfillment & Private Shipping Address / Contact Info */}
          <div className="grid sm:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-md border bg-card space-y-1.5">
              <div className="font-semibold uppercase tracking-wider text-[10px] text-muted-foreground flex items-center gap-1">
                {request.fulfillmentMethod === "shipping" ? (
                  <>
                    <Lock className="w-3 h-3 text-primary" /> Shipping Address
                  </>
                ) : (
                  <>
                    <MapPin className="w-3 h-3 text-primary" /> Pickup
                  </>
                )}
              </div>
              {request.fulfillmentMethod === "shipping" ? (
                <div className="space-y-0.5" data-testid="private-shipping-address">
                  <div className="font-medium">{request.shippingName}</div>
                  <div className="text-muted-foreground whitespace-pre-wrap">
                    {request.shippingAddress}
                  </div>
                  <div className="text-[10px] text-muted-foreground pt-1">
                    Private to buyer & seller
                  </div>
                </div>
              ) : (
                <p className="text-muted-foreground">
                  {request.listingPickupLocation || "Coordinate in messages below."}
                </p>
              )}
              {(isSeller || isAdmin) && (
                <div className="pt-2 mt-2 border-t space-y-1">
                  <div className="font-medium text-foreground">Buyer Contact</div>
                  <div className="flex items-center gap-1.5 text-muted-foreground">
                    <Mail className="w-3 h-3" />
                    <a href={`mailto:${request.buyerEmail}`} className="underline hover:text-primary">
                      {request.buyerEmail}
                    </a>
                  </div>
                  {request.buyerPhone && (
                    <div className="flex items-center gap-1.5 text-muted-foreground">
                      <Phone className="w-3 h-3" />
                      <a href={`tel:${request.buyerPhone}`} className="underline hover:text-primary">
                        {request.buyerPhone}
                      </a>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Seller P2P Payment Options */}
            <div className="p-3 rounded-md border bg-card space-y-1.5">
              <div className="font-semibold uppercase tracking-wider text-[10px] text-muted-foreground flex items-center gap-1">
                <DollarSign className="w-3 h-3 text-primary" /> Payment
              </div>
              <div className="text-[11px] text-muted-foreground">
                Selected: <strong className="text-foreground">{paymentMethodLabel(request.paymentMethod)}</strong>
              </div>
              <div className="space-y-1.5 pt-1">
                {request.acceptsVenmo && request.venmoHandle && (
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate">
                      Venmo: <strong>{request.venmoHandle}</strong>
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-6 px-1.5 text-[11px]"
                        onClick={() => copyValue(request.venmoHandle!, "Venmo handle")}
                      >
                        <Copy className="w-3 h-3" />
                      </Button>
                      <a
                        href={buildVenmoUrl(request.venmoHandle)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center text-primary hover:underline text-[11px]"
                      >
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                )}
                {request.acceptsCashApp && request.cashAppTag && (
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate">
                      Cash App: <strong>{request.cashAppTag}</strong>
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-6 px-1.5 text-[11px]"
                        onClick={() => copyValue(request.cashAppTag!, "Cash App tag")}
                      >
                        <Copy className="w-3 h-3" />
                      </Button>
                      <a
                        href={buildCashAppUrl(request.cashAppTag)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center text-primary hover:underline text-[11px]"
                      >
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                )}
                {request.acceptsPaypal && request.paypalHandle && (
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate">
                      PayPal: <strong>{request.paypalHandle}</strong>
                    </span>
                    <div className="flex items-center gap-1 shrink-0">
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        className="h-6 px-1.5 text-[11px]"
                        onClick={() => copyValue(request.paypalHandle!, "PayPal")}
                      >
                        <Copy className="w-3 h-3" />
                      </Button>
                      {paypalUrl && (
                        <a
                          href={paypalUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center text-primary hover:underline text-[11px]"
                        >
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      )}
                    </div>
                  </div>
                )}
                {request.acceptsZelle && request.zelleInfo && (
                  <div className="flex items-center justify-between gap-1">
                    <span className="truncate">
                      Zelle: <strong>{request.zelleInfo}</strong>
                    </span>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      className="h-6 px-1.5 text-[11px] shrink-0"
                      onClick={() => copyValue(request.zelleInfo!, "Zelle info")}
                    >
                      <Copy className="w-3 h-3" />
                    </Button>
                  </div>
                )}
                {request.acceptsInPerson && (
                  <div className="text-muted-foreground">Cash / In-Person accepted</div>
                )}
              </div>
            </div>
          </div>

          {/* Negotiation / Lifecycle Controls */}
          {(sellerCanRespond ||
            buyerCanRespond ||
            (isBuyer && (isNegotiating || request.status === "accepted")) ||
            ((isSeller || isAdmin) && request.status === "accepted")) && (
            <div className="p-3.5 rounded-md border border-primary/25 bg-primary/5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-semibold text-primary">
                  {sellerCanRespond
                    ? "Respond to offer"
                    : buyerCanRespond
                      ? `Countered at ${formatCents(request.offerAmountCents)}`
                      : request.status === "accepted"
                        ? "Accepted — coordinate handoff"
                        : "Waiting for response"}
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {sellerCanRespond && (
                    <>
                      <Button
                        size="sm"
                        onClick={() => actionMutation.mutate({ action: "accept" })}
                        disabled={actionMutation.isPending}
                        data-testid="button-accept-offer"
                      >
                        <Check className="w-3.5 h-3.5 mr-1" />
                        Accept {formatCents(request.offerAmountCents)}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setShowCounterForm((v) => !v)}
                        data-testid="button-toggle-counter"
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5 mr-1" />
                        Counter
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        className="text-destructive"
                        onClick={() => actionMutation.mutate({ action: "decline" })}
                        disabled={actionMutation.isPending}
                        data-testid="button-decline-offer"
                      >
                        <XCircle className="w-3.5 h-3.5 mr-1" />
                        Decline
                      </Button>
                    </>
                  )}

                  {buyerCanRespond && (
                    <>
                      <Button
                        size="sm"
                        onClick={() => actionMutation.mutate({ action: "accept" })}
                        disabled={actionMutation.isPending}
                        data-testid="button-accept-counter"
                      >
                        <Check className="w-3.5 h-3.5 mr-1" />
                        Accept {formatCents(request.offerAmountCents)}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => setShowCounterForm((v) => !v)}
                        data-testid="button-toggle-counter-back"
                      >
                        <ArrowLeftRight className="w-3.5 h-3.5 mr-1" />
                        Counter
                      </Button>
                    </>
                  )}

                  {isBuyer && (isNegotiating || request.status === "accepted") && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => actionMutation.mutate({ action: "withdraw" })}
                      disabled={actionMutation.isPending}
                      data-testid="button-withdraw-offer"
                    >
                      Withdraw
                    </Button>
                  )}

                  {(isSeller || isAdmin) && request.status === "accepted" && (
                    <>
                      <Button
                        size="sm"
                        onClick={() => actionMutation.mutate({ action: "complete" })}
                        disabled={actionMutation.isPending}
                        data-testid="button-mark-sold"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                        {request.listingInventorySource === "club_shirt_inventory" ? "Mark completed" : "Mark sold"}
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => actionMutation.mutate({ action: "reopen" })}
                        disabled={actionMutation.isPending}
                        data-testid="button-reopen-listing"
                      >
                        <RotateCcw className="w-3.5 h-3.5 mr-1" />
                        Reopen
                      </Button>
                    </>
                  )}
                </div>
              </div>

              {showCounterForm && (
                <form
                  onSubmit={handleSendCounter}
                  className="pt-2 border-t border-primary/20 grid sm:grid-cols-3 gap-2 items-end"
                  data-testid="form-counter-offer"
                >
                  <div className="space-y-1">
                    <Label htmlFor="counter-amount" className="text-xs">
                      Price ($) *
                    </Label>
                    <Input
                      id="counter-amount"
                      type="number"
                      step="0.01"
                      min="0"
                      value={counterDollars}
                      onChange={(e) => setCounterDollars(e.target.value)}
                      required
                      data-testid="input-counter-amount"
                    />
                  </div>
                  <div className="space-y-1 sm:col-span-2">
                    <Label htmlFor="counter-note" className="text-xs">
                      Note (optional)
                    </Label>
                    <div className="flex gap-2">
                      <Input
                        id="counter-note"
                        value={counterNote}
                        onChange={(e) => setCounterNote(e.target.value)}
                        placeholder="Add a note (optional)"
                        data-testid="input-counter-note"
                      />
                      <Button
                        type="submit"
                        size="sm"
                        disabled={actionMutation.isPending}
                        data-testid="button-submit-counter"
                      >
                        Send
                      </Button>
                    </div>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* Buyer <-> Seller Message Thread */}
          <div className="border rounded-md overflow-hidden flex flex-col">
            <div className="px-3 py-2 bg-muted/50 border-b flex items-center justify-between">
              <span className="text-xs font-semibold flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5 text-primary" />
                Messages
              </span>
              <span className="text-[10px] text-muted-foreground">Private</span>
            </div>

            <div
              className="p-3 space-y-2.5 max-h-64 overflow-y-auto bg-background"
              data-testid="offer-message-list"
            >
              {loadingMessages ? (
                <div className="space-y-2">
                  <Skeleton className="h-10 w-3/4" />
                  <Skeleton className="h-10 w-2/3 ml-auto" />
                </div>
              ) : messages.length === 0 ? (
                <p className="text-xs text-muted-foreground text-center py-6">
                  No messages yet.
                </p>
              ) : (
                messages.map((msg) => {
                  const isMine = msg.senderId === currentUserId;
                  const isEvent = msg.messageType !== "chat";

                  if (isEvent) {
                    return (
                      <div
                        key={msg.id}
                        className="text-xs bg-muted/50 border rounded-md px-3 py-2 space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
                          <span className="font-semibold text-foreground">
                            {msg.senderName}{" "}
                            <span className="uppercase font-normal">({msg.senderRole})</span>
                          </span>
                          <span>
                            {msg.createdAt
                              ? new Date(msg.createdAt).toLocaleString(undefined, {
                                  month: "short",
                                  day: "numeric",
                                  hour: "numeric",
                                  minute: "2-digit",
                                })
                              : ""}
                          </span>
                        </div>
                        <p className="whitespace-pre-wrap text-foreground">{msg.body}</p>
                      </div>
                    );
                  }

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMine ? "items-end" : "items-start"}`}
                    >
                      <div
                        className={`max-w-[82%] rounded-md px-3 py-2 text-xs space-y-0.5 ${
                          isMine
                            ? "bg-primary text-primary-foreground"
                            : "bg-muted text-foreground border"
                        }`}
                      >
                        <div
                          className={`flex items-center gap-1.5 text-[10px] ${
                            isMine ? "text-primary-foreground/80" : "text-muted-foreground"
                          }`}
                        >
                          <span className="font-semibold">{msg.senderName}</span>
                          <span>·</span>
                          <span className="capitalize">{msg.senderRole}</span>
                        </div>
                        <p className="whitespace-pre-wrap leading-relaxed">{msg.body}</p>
                      </div>
                      <span className="text-[10px] text-muted-foreground mt-0.5 px-1">
                        {msg.createdAt
                          ? new Date(msg.createdAt).toLocaleTimeString(undefined, {
                              hour: "numeric",
                              minute: "2-digit",
                            })
                          : ""}
                      </span>
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            <form
              onSubmit={handleSendChat}
              className="p-2 bg-muted/30 border-t flex items-center gap-2"
              data-testid="form-offer-message"
            >
              <Input
                value={chatBody}
                onChange={(e) => setChatBody(e.target.value)}
                placeholder="Write a message"
                className="text-xs h-9"
                data-testid="input-offer-message"
              />
              <Button
                type="submit"
                size="sm"
                disabled={sendMessageMutation.isPending || !chatBody.trim()}
                data-testid="button-send-offer-message"
              >
                <Send className="w-3.5 h-3.5 mr-1" />
                Send
              </Button>
            </form>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
