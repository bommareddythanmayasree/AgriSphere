"use client";

import React, { useMemo, useState } from "react";
import { MapPin, Search } from "lucide-react";
import { CropIllustration } from "@/components/visual/CropVisuals";
import { DataNotice } from "@/components/shared";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useAsyncData, useFarmContext } from "@/hooks";
import { formatINR } from "@/lib/format";
import { getCopy } from "@/lib/i18n";
import { referenceDataService } from "@/services";
import { MarketplaceListing } from "@/types";

export function MarketplaceModule() {
  const { language } = useFarmContext();
  const copy = getCopy(language);
  const listingsState = useAsyncData(() => referenceDataService.listMarketplaceListings(), []);
  const [search, setSearch] = useState("");
  const [active, setActive] = useState<MarketplaceListing | null>(null);

  const filtered = useMemo(() => {
    const q = search.toLowerCase();
    return (listingsState.data ?? []).filter(
      (i) => !q || i.title.toLowerCase().includes(q) || i.location.toLowerCase().includes(q)
    );
  }, [listingsState.data, search]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold">{copy.more.items.marketplace.title}</h1>
          <p className="text-sm text-muted-foreground mt-1">{copy.more.items.marketplace.desc}</p>
        </div>
        <Badge variant="muted">{copy.common.sampleData}</Badge>
      </div>

      <DataNotice tone="info">
        {language === "te"
          ? "ఇక్కడ ఉన్న వస్తువులు మరియు ధరలు నమూనా సమాచారం మాత్రమే."
          : "Sample listings only — live buying and selling requires backend integration."}
      </DataNotice>

      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-3 h-4 w-4 text-muted-foreground" />
        <Input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder={language === "te" ? "విత్తనాలు, పరికరాలు వెతకండి..." : "Search seeds, tools, crops..."}
          className="pl-9 rounded-full h-11"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {filtered.map((item) => (
          <div key={item.id} className="rounded-3xl border border-border bg-card p-5 shadow-sm flex flex-col justify-between gap-4">
            <div className="flex items-start gap-3.5">
              <CropIllustration cropName={item.title} className="h-14 w-14 shrink-0" />
              <div className="space-y-1 min-w-0">
                <Badge variant={item.listingType === "Sell Produce" ? "success" : "secondary"}>
                  {item.listingType}
                </Badge>
                <h2 className="font-bold text-sm text-foreground leading-snug">{item.title}</h2>
                <p className="text-xs text-muted-foreground flex items-center gap-1">
                  <MapPin className="h-3 w-3" /> {item.location}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between pt-3 border-t border-border/70">
              <div>
                <div className="text-lg font-bold text-forest-900 tabular-nums">{formatINR(item.priceInr)}</div>
                <div className="text-[10px] text-muted-foreground">{item.unit}</div>
              </div>
              <Button variant="outline" size="sm" className="rounded-full font-semibold" onClick={() => setActive(item)}>
                {copy.common.learnMore}
              </Button>
            </div>
          </div>
        ))}
      </div>

      <Dialog open={!!active} onOpenChange={(o) => !o && setActive(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{active?.title}</DialogTitle>
          </DialogHeader>
          {active && (
            <div className="space-y-3 text-sm">
              <div className="text-2xl font-bold text-forest-900 tabular-nums">
                {formatINR(active.priceInr)} <span className="text-xs font-normal text-muted-foreground">{active.unit}</span>
              </div>
              <p className="text-muted-foreground leading-relaxed">{active.description}</p>
              <DataNotice tone="info">
                {active.sellerName} · {active.location}, {active.state}. {copy.common.sampleData}.
              </DataNotice>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  );
}
