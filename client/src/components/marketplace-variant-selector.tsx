import { useMemo } from "react";
import {
  APPAREL_SIZES,
  CLUB_SHIRT_INVENTORY_SOURCE,
  type ShirtInventoryItem,
} from "@shared/schema";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export { APPAREL_SIZES, CLUB_SHIRT_INVENTORY_SOURCE };

export function isClubShirtInventoryListing(listing: {
  inventorySource?: string | null;
}): boolean {
  return listing.inventorySource === CLUB_SHIRT_INVENTORY_SOURCE;
}

export function formatApparelVariant(
  material?: string | null,
  size?: string | null,
): string | null {
  const parts = [material, size].map((part) => part?.trim()).filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
}

export function inventoryTotalQuantity(options: ShirtInventoryItem[] | null | undefined): number {
  return (options ?? []).reduce((sum, item) => sum + Math.max(0, item.quantity), 0);
}

export function inventoryInStockOptions(
  options: ShirtInventoryItem[] | null | undefined,
): ShirtInventoryItem[] {
  return (options ?? []).filter((item) => item.quantity > 0);
}

export function ApparelSizeBadge({
  size,
  material,
  className = "text-[10px]",
}: {
  size?: string | null;
  material?: string | null;
  className?: string;
}) {
  const label = formatApparelVariant(material, size);
  if (!label && !size) return null;
  return (
    <Badge variant="outline" className={className} data-testid="badge-apparel-size">
      {label || `Size ${size}`}
    </Badge>
  );
}

export function ApparelSizeSelector({
  size,
  customSize,
  onSizeChange,
  onCustomSizeChange,
  idPrefix = "apparel",
}: {
  size: string;
  customSize: string;
  onSizeChange: (value: string) => void;
  onCustomSizeChange: (value: string) => void;
  idPrefix?: string;
}) {
  const selectValue = size || "__none__";
  const showCustom = size === "__custom__";

  return (
    <div className="space-y-1.5">
      <Label htmlFor={`${idPrefix}-size`}>Size</Label>
      <Select
        value={selectValue}
        onValueChange={(value) => onSizeChange(value === "__none__" ? "" : value)}
      >
        <SelectTrigger id={`${idPrefix}-size`} data-testid="select-apparel-size">
          <SelectValue placeholder="Select size (optional)" />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="__none__">Not specified</SelectItem>
          {APPAREL_SIZES.map((option) => (
            <SelectItem key={option} value={option}>
              {option}
            </SelectItem>
          ))}
          <SelectItem value="__custom__">Custom</SelectItem>
        </SelectContent>
      </Select>
      {showCustom && (
        <Input
          value={customSize}
          onChange={(e) => onCustomSizeChange(e.target.value)}
          placeholder="Custom size"
          maxLength={40}
          data-testid="input-apparel-custom-size"
        />
      )}
    </div>
  );
}

export function InventoryStockSummary({
  options,
  emptyLabel = "No in-stock sizes right now.",
}: {
  options: ShirtInventoryItem[] | null | undefined;
  emptyLabel?: string;
}) {
  const inStock = inventoryInStockOptions(options);
  const grouped = useMemo(() => {
    const map = new Map<string, ShirtInventoryItem[]>();
    for (const item of inStock) {
      const list = map.get(item.material) ?? [];
      list.push(item);
      map.set(item.material, list);
    }
    return Array.from(map.entries());
  }, [inStock]);

  if (inStock.length === 0) {
    return (
      <p className="text-xs text-muted-foreground" data-testid="text-inventory-empty">
        {emptyLabel}
      </p>
    );
  }

  return (
    <div className="space-y-2" data-testid="inventory-stock-summary">
      {grouped.map(([material, items]) => (
        <div key={material} className="space-y-1">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {material}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {items.map((item) => (
              <Badge key={`${item.material}-${item.size}`} variant="outline" className="text-[10px]">
                {item.size} · {item.quantity} left
              </Badge>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

export function MarketplaceVariantSelector({
  options,
  material,
  size,
  onMaterialChange,
  onSizeChange,
  required = true,
}: {
  options: ShirtInventoryItem[] | null | undefined;
  material: string;
  size: string;
  onMaterialChange: (value: string) => void;
  onSizeChange: (value: string) => void;
  required?: boolean;
}) {
  const allOptions = options ?? [];
  const materials = useMemo(() => {
    const unique = Array.from(new Set(allOptions.map((item) => item.material)));
    return unique.sort((a, b) => a.localeCompare(b));
  }, [allOptions]);

  const sizesForMaterial = useMemo(() => {
    if (!material) return [];
    const preferredOrder = [...APPAREL_SIZES];
    return allOptions
      .filter((item) => item.material === material)
      .sort((a, b) => {
        const aIdx = preferredOrder.indexOf(a.size as (typeof APPAREL_SIZES)[number]);
        const bIdx = preferredOrder.indexOf(b.size as (typeof APPAREL_SIZES)[number]);
        if (aIdx === -1 && bIdx === -1) return a.size.localeCompare(b.size);
        if (aIdx === -1) return 1;
        if (bIdx === -1) return -1;
        return aIdx - bIdx;
      });
  }, [allOptions, material]);

  const selected = sizesForMaterial.find((item) => item.size === size);
  const materialHasStock = (value: string) =>
    allOptions.some((item) => item.material === value && item.quantity > 0);

  return (
    <div className="space-y-3 p-3 rounded-md border bg-background" data-testid="marketplace-variant-selector">
      <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
        Choose material & size{required ? " *" : ""}
      </div>
      <div className="grid sm:grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor="variant-material">Material{required ? " *" : ""}</Label>
          <Select
            value={material || undefined}
            onValueChange={(value) => {
              onMaterialChange(value);
              onSizeChange("");
            }}
          >
            <SelectTrigger id="variant-material" data-testid="select-variant-material">
              <SelectValue placeholder="Select material" />
            </SelectTrigger>
            <SelectContent>
              {materials.map((option) => {
                const inStock = materialHasStock(option);
                return (
                  <SelectItem key={option} value={option} disabled={!inStock}>
                    {option}
                    {!inStock ? " (out of stock)" : ""}
                  </SelectItem>
                );
              })}
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="variant-size">Size{required ? " *" : ""}</Label>
          <Select
            value={size || undefined}
            onValueChange={onSizeChange}
            disabled={!material}
          >
            <SelectTrigger id="variant-size" data-testid="select-variant-size">
              <SelectValue placeholder={material ? "Select size" : "Select material first"} />
            </SelectTrigger>
            <SelectContent>
              {sizesForMaterial.map((item) => (
                <SelectItem
                  key={`${item.material}-${item.size}`}
                  value={item.size}
                  disabled={item.quantity <= 0}
                >
                  {item.size}
                  {item.quantity > 0 ? ` · ${item.quantity} left` : " · out of stock"}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>
      {selected && selected.quantity > 0 && (
        <p className="text-[11px] text-muted-foreground" data-testid="text-variant-stock">
          {selected.quantity} {selected.quantity === 1 ? "shirt" : "shirts"} left in {selected.material} {selected.size}.
        </p>
      )}
    </div>
  );
}

export function ListingApparelSummary({
  listing,
  compact = false,
}: {
  listing: {
    category: string;
    apparelSize?: string | null;
    apparelMaterial?: string | null;
    inventorySource?: string | null;
    variantOptions?: ShirtInventoryItem[] | null;
  };
  compact?: boolean;
}) {
  if (listing.category !== "Apparel" && !isClubShirtInventoryListing(listing)) {
    return null;
  }

  if (isClubShirtInventoryListing(listing)) {
    const total = inventoryTotalQuantity(listing.variantOptions);
    if (total <= 0) {
      return (
        <Badge variant="outline" className="text-[10px] border-destructive/40 text-destructive" data-testid="badge-out-of-stock">
          Out of Stock
        </Badge>
      );
    }
    if (compact) {
      return (
        <Badge variant="outline" className="text-[10px]" data-testid="badge-multiple-sizes">
          Multiple sizes available
        </Badge>
      );
    }
    return (
      <div className="space-y-1.5" data-testid="listing-inventory-summary">
        <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Available sizes
        </div>
        <InventoryStockSummary options={listing.variantOptions} />
      </div>
    );
  }

  if (!listing.apparelSize && !listing.apparelMaterial) return null;

  return (
    <ApparelSizeBadge
      size={listing.apparelSize}
      material={listing.apparelMaterial}
      className={compact ? "text-[10px]" : "text-xs"}
    />
  );
}
