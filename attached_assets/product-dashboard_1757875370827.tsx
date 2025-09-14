"use client";

import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/lib/supabase/client";

type Product = {
  id: string;
  name: string | null;
  brand: string | null;
  model: string | null;
  category: string | null;
  ai_confidence: number | null;
  description: string | null;
  key_features: string[] | null;
  technical_specs: any | null;
  dimensions: any | null;
  status: string | null;
  current_step: string | null;
  item_condition?: string | null;
  condition_details?: string | null;
  seo_data?: any | null;
  created_at?: string;
  updated_at?: string;
};

type ProductImage = {
  id: string;
  product_id: string;
  image_url: string | null;
  is_primary: boolean | null;
  created_at?: string;
};

type ExternalListing = {
  id: string;
  product_id: string;
  vendor: string;
  external_id: string | null;
  url: string;
  title: string | null;
  price_cents: number | null;
  currency: string | null;
  condition: string | null;
  seller: string | null;
  available: boolean | null;
  scraped_at: string | null;
  rating?: number | null;
  review_count?: number | null;
} & Record<string, any>;

type ProductRow = Product & {
  search_query?: string | null;
  last_enriched_at?: string | null;
};

/** ---------- UI helpers ---------- */

function SectionTitle({ children }: { children: React.ReactNode }) {
  return <h4 className="text-sm font-semibold tracking-wide text-neutral-300">{children}</h4>;
}

function FieldRow({
  label,
  value,
}: {
  label: string;
  value: React.ReactNode;
}) {
  return (
    <div className="grid grid-cols-12 gap-3 py-1.5">
      <div className="col-span-4 text-neutral-400 text-sm">{label}</div>
      <div className="col-span-8 text-neutral-100 text-sm">{value ?? <span className="opacity-60">—</span>}</div>
    </div>
  );
}

function MarketResearch({ productId }: { productId: string }) {
  const [listings, setListings] = useState<ExternalListing[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoading(true);
      const { data, error } = await supabase
        .from("external_listings")
        .select("*")
        .eq("product_id", productId)
        .order("price_cents", { ascending: true });
      
      if (mounted) {
        if (!error) setListings(data || []);
        setLoading(false);
      }
    })();
    return () => { mounted = false; };
  }, [productId]);

  if (loading) {
    return <div className="h-[120px] rounded-lg bg-neutral-900/40 animate-pulse" />;
  }

  const amazonListing = listings.find(l => l.vendor === 'amazon');
  const ebayListing = listings.find(l => l.vendor === 'ebay');
  const allPrices = listings.filter(l => l.price_cents).map(l => l.price_cents!);
  const msrp = Math.max(...allPrices) / 100;
  const competitive = Math.min(...allPrices) / 100;

  return (
    <div className="rounded-lg ring-1 ring-neutral-800 bg-neutral-900/40 p-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <FieldRow 
            label="Amazon Price ($)" 
            value={amazonListing?.price_cents ? `${(amazonListing.price_cents / 100).toFixed(2)}` : "—"} 
          />
          <FieldRow 
            label="Amazon Link" 
            value={amazonListing?.url ? (
              <a href={amazonListing.url} target="_blank" rel="noreferrer" className="text-blue-400 hover:underline text-xs">
                View on Amazon
              </a>
            ) : "—"} 
          />
          <FieldRow 
            label="eBay Price ($)" 
            value={ebayListing?.price_cents ? `${(ebayListing.price_cents / 100).toFixed(2)}` : "—"} 
          />
          <FieldRow 
            label="eBay Link" 
            value={ebayListing?.url ? (
              <a href={ebayListing.url} target="_blank" rel="noreferrer" className="text-blue-400 hover:underline text-xs">
                View on eBay
              </a>
            ) : "—"} 
          />
        </div>
        <div>
          <FieldRow label="MSRP ($)" value={allPrices.length ? msrp.toFixed(2) : "—"} />
          <FieldRow label="Competitive Price ($)" value={allPrices.length ? competitive.toFixed(2) : "—"} />
          <FieldRow label="Total Listings" value={listings.length} />
          <FieldRow 
            label="Avg Rating" 
            value={
              listings.filter(l => l.rating).length 
                ? (listings.reduce((sum, l) => sum + (l.rating || 0), 0) / listings.filter(l => l.rating).length).toFixed(1)
                : "—"
            } 
          />
        </div>
      </div>
    </div>
  );
}

function SEOAnalysis({ product, onGenerate }: { product: Product; onGenerate: () => void }) {
  const [generating, setGenerating] = useState(false);
  const [seoData, setSeoData] = useState(product.seo_data);

  const generateSEO = async () => {
    setGenerating(true);
    try {
      // Get marketplace data for SEO context
      const { data: listings } = await supabase
        .from("external_listings")
        .select("vendor, price_cents")
        .eq("product_id", product.id);

      const amazonPrice = (listings as any)?.find((l: any) => l.vendor === 'amazon')?.price_cents;
      const ebayPrice = (listings as any)?.find((l: any) => l.vendor === 'ebay')?.price_cents;
      const allPrices = (listings as any)?.filter((l: any) => l.price_cents).map((l: any) => l.price_cents!) || [];
      
      const response = await fetch('/api/seo', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: product.id,
          productModel: product.model,
          productName: product.name,
          brand: product.brand,
          condition: product.item_condition || 'Good',
          description: product.description,
          keyFeatures: product.key_features || [],
          marketplaceData: {
            amazonPrice: amazonPrice ? amazonPrice / 100 : undefined,
            ebayPrice: ebayPrice ? ebayPrice / 100 : undefined,
            msrp: allPrices.length ? Math.max(...allPrices) / 100 : undefined,
          }
        })
      });

      const result = await response.json();
      if (result.data) {
        setSeoData(result.data);
        onGenerate();
      }
    } catch (error) {
      console.error('SEO generation failed:', error);
    }
    setGenerating(false);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <SectionTitle>SEO Analysis</SectionTitle>
        <button
          onClick={generateSEO}
          disabled={generating}
          className="px-3 py-1 text-xs bg-green-600 hover:bg-green-500 disabled:opacity-50 text-white rounded-md transition"
        >
          {generating ? 'Generating...' : seoData ? 'Regenerate' : 'Generate'}
        </button>
      </div>
      
      {seoData ? (
        <div className="rounded-lg ring-1 ring-neutral-800 bg-neutral-900/40 p-4 space-y-3">
          <div>
            <label className="text-xs text-neutral-400 uppercase tracking-wide">SEO Title</label>
            <div className="text-sm text-neutral-100 bg-neutral-800/50 p-2 rounded mt-1">
              {seoData.title}
            </div>
            <div className="text-xs text-neutral-400 mt-1">{seoData.title?.length || 0}/60</div>
          </div>
          
          <div>
            <label className="text-xs text-neutral-400 uppercase tracking-wide">URL Slug</label>
            <div className="text-sm text-neutral-100 bg-neutral-800/50 p-2 rounded mt-1 font-mono">
              {seoData.urlSlug}
            </div>
          </div>
          
          <div>
            <label className="text-xs text-neutral-400 uppercase tracking-wide">Meta Description</label>
            <div className="text-sm text-neutral-100 bg-neutral-800/50 p-2 rounded mt-1">
              {seoData.metaDescription}
            </div>
            <div className="text-xs text-neutral-400 mt-1">{seoData.metaDescription?.length || 0}/160</div>
          </div>
          
          <div>
            <label className="text-xs text-neutral-400 uppercase tracking-wide">Keywords</label>
            <div className="flex flex-wrap gap-1 mt-1">
              {seoData.keywords?.map((keyword: string, i: number) => (
                <span key={i} className="px-2 py-1 bg-blue-600/20 text-blue-300 text-xs rounded">
                  {keyword}
                </span>
              ))}
            </div>
          </div>
          
          <div>
            <label className="text-xs text-neutral-400 uppercase tracking-wide">Tags</label>
            <div className="flex flex-wrap gap-1 mt-1">
              {seoData.tags?.map((tag: string, i: number) => (
                <span key={i} className="px-2 py-1 bg-purple-600/20 text-purple-300 text-xs rounded">
                  {tag}
                </span>
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div className="rounded-lg ring-1 ring-neutral-800 bg-neutral-900/40 p-4 text-center">
          <p className="text-sm text-neutral-400">No SEO analysis generated yet</p>
        </div>
      )}
    </div>
  );
}

function Badge({ tone = "ready", children }: { tone?: "ready" | "uploaded" | "analyzing" | "enriching_analysis" | "enriching_specs" | "enriching_pricing" | "failed"; children: React.ReactNode }) {
  const map: Record<string, string> = {
    ready: "bg-emerald-900/40 text-emerald-300 ring-1 ring-emerald-700/40",
    uploaded: "bg-sky-900/30 text-sky-300 ring-1 ring-sky-700/40",
    analyzing: "bg-amber-900/30 text-amber-300 ring-1 ring-amber-700/40",
    enriching_analysis: "bg-indigo-900/30 text-indigo-300 ring-1 ring-indigo-700/40",
    enriching_specs: "bg-purple-900/30 text-purple-300 ring-1 ring-purple-700/40", 
    enriching_pricing: "bg-blue-900/30 text-blue-300 ring-1 ring-blue-700/40",
    failed: "bg-rose-900/30 text-rose-300 ring-1 ring-rose-700/40",
  };
  return (
    <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${map[tone] || map.ready}`}>{children}</span>
  );
}

function JsonToRows({ json }: { json: any }) {
  const parsed = useMemo(() => {
    if (!json) return null;
    try {
      return typeof json === "string" ? JSON.parse(json) : json;
    } catch {
      return null;
    }
  }, [json]);

  if (!parsed || typeof parsed !== "object") {
    return <div className="text-sm text-neutral-400">—</div>;
  }

  const entries = Object.entries(parsed);
  if (!entries.length) {
    return <div className="text-sm text-neutral-400">—</div>;
  }

  return (
    <div className="divide-y divide-neutral-800/70 rounded-md bg-neutral-900/40 ring-1 ring-neutral-800">
      {entries.map(([k, v]) => (
        <div key={k} className="px-3 py-2 grid grid-cols-12 gap-3">
          <div className="col-span-5 text-neutral-400 text-xs">{k}</div>
          <div className="col-span-7 text-neutral-100 text-sm break-words">
            {typeof v === "object" ? JSON.stringify(v) : String(v)}
          </div>
        </div>
      ))}
    </div>
  );
}

function ImageStrip({ images }: { images: ProductImage[] }) {
  if (!images?.length) return null;

  const sorted = [...images].sort((a, b) => Number(b.is_primary) - Number(a.is_primary));

  return (
    <div className="w-full">
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
        {sorted.map((img) => (
          <div
            key={img.id}
            className={`relative aspect-[4/3] rounded-md overflow-hidden ring-1 ring-neutral-800 bg-neutral-900/60 ${img.is_primary ? "col-span-2 md:col-span-2 lg:col-span-2" : ""}`}
            title={img.is_primary ? "Primary image" : undefined}
          >
            <img
              src={img.image_url ?? ""}
              alt="Product"
              className="absolute inset-0 w-full h-full object-contain bg-neutral-950"
            />
            {img.is_primary && (
              <span className="absolute left-2 top-2 text-[10px] uppercase tracking-wide bg-emerald-900/50 text-emerald-200 px-1.5 py-0.5 rounded">
                Primary
              </span>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function ExpandedResults({ product, onUpdate }: { product: Product; onUpdate: () => void }) {
  const [images, setImages] = useState<ProductImage[]>([]);
  const [loadingImages, setLoadingImages] = useState<boolean>(false);
  const [condition, setCondition] = useState(product.item_condition || 'Good');
  const [conditionDetails, setConditionDetails] = useState(product.condition_details || '');

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoadingImages(true);
      const { data, error } = await supabase
        .from("product_images")
        .select("id, product_id, image_url, is_primary, created_at")
        .eq("product_id", product.id)
        .order("is_primary", { ascending: false })
        .order("created_at", { ascending: true });

      if (mounted) {
        if (!error && data) setImages(data as ProductImage[]);
        setLoadingImages(false);
      }
    })();

    return () => { mounted = false; };
  }, [product.id]);

  const updateCondition = async () => {
    const updates: Record<string, any> = {
      item_condition: condition,
      condition_details: conditionDetails
    };
    
    const { error } = await (supabase
      .from('products')
      .update({
        item_condition: condition,
        condition_details: conditionDetails
      } as never)
      .eq('id', product.id));

    if (!error) {
      onUpdate();
    }
  };

  return (
    <div className="mt-5 space-y-6">
      <div className="px-2">
        {loadingImages ? (
          <div className="h-28 rounded-md bg-neutral-900/40 animate-pulse" />
        ) : (
          <ImageStrip images={images} />
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 space-y-5">
          <div className="space-y-2">
            <SectionTitle>Identification</SectionTitle>
            <div className="rounded-lg ring-1 ring-neutral-800 bg-neutral-900/40 p-4">
              <FieldRow label="Name" value={product.name} />
              <FieldRow label="Brand" value={product.brand} />
              <FieldRow label="Model" value={product.model} />
              <FieldRow label="Category" value={product.category} />
              <FieldRow
                label="AI Confidence"
                value={
                  product.ai_confidence !== null && product.ai_confidence !== undefined
                    ? `${Math.round(product.ai_confidence)}%`
                    : "—"
                }
              />
            </div>
          </div>

          <div className="space-y-2">
            <SectionTitle>Condition</SectionTitle>
            <div className="rounded-lg ring-1 ring-neutral-800 bg-neutral-900/40 p-4 space-y-3">
              <div>
                <label className="text-xs text-neutral-400 uppercase tracking-wide">Item Condition</label>
                <select
                  value={condition}
                  onChange={(e) => setCondition(e.target.value)}
                  onBlur={updateCondition}
                  className="w-full mt-1 px-3 py-2 bg-neutral-800 border border-neutral-700 rounded-md text-neutral-100 text-sm"
                >
                  <option value="New">New</option>
                  <option value="Like New">Like New</option>
                  <option value="Good">Good</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-neutral-400 uppercase tracking-wide">Condition Details</label>
                <textarea
                  value={conditionDetails}
                  onChange={(e) => setConditionDetails(e.target.value)}
                  onBlur={updateCondition}
                  placeholder="Describe the item's condition..."
                  className="w-full mt-1 px-3 py-2 bg-neutral-800 border border-neutral-700 rounded-md text-neutral-100 text-sm h-20 resize-none"
                />
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <SectionTitle>Market Research</SectionTitle>
            <MarketResearch productId={product.id} />
          </div>

          <div className="space-y-2">
            <SectionTitle>Description</SectionTitle>
            <div className="rounded-lg ring-1 ring-neutral-800 bg-neutral-900/40 p-4 text-sm text-neutral-100">
              {product.description || <span className="opacity-60">—</span>}
            </div>
          </div>

          <div className="space-y-2">
            <SectionTitle>Key features</SectionTitle>
            <div className="rounded-lg ring-1 ring-neutral-800 bg-neutral-900/40 p-4">
              {product.key_features?.length ? (
                <ul className="list-disc pl-5 space-y-1 text-sm text-neutral-100">
                  {product.key_features.map((f, i) => (
                    <li key={i}>{f}</li>
                  ))}
                </ul>
              ) : (
                <div className="text-sm text-neutral-400">—</div>
              )}
            </div>
          </div>
        </div>

        <div className="space-y-5">
          <div className="space-y-2">
            <SectionTitle>Specifications</SectionTitle>
            <JsonToRows json={product.technical_specs} />
          </div>

          <div className="space-y-2">
            <SectionTitle>Dimensions</SectionTitle>
            <JsonToRows json={product.dimensions} />
          </div>

          <SEOAnalysis product={product} onGenerate={onUpdate} />

          <div className="space-y-2">
            <SectionTitle>Publish</SectionTitle>
            <div className="rounded-lg ring-1 ring-neutral-800 bg-neutral-900/40 p-4">
              <button
                type="button"
                className="w-full px-4 py-2 rounded-md bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium transition"
                onClick={() => alert("Hook this to your WooCommerce publish flow")}
              >
                Publish to WooCommerce
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function ProductDashboard() {
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  const [loading, setLoading] = useState(true);

  const fetchProducts = async () => {
    const { data, error } = await supabase
      .from("products")
      .select(`id, name, brand, model, category,
        ai_confidence, description, key_features, technical_specs, dimensions,
        status, current_step, item_condition, condition_details, seo_data,
        created_at, updated_at, primary_image_url,
        search_query, last_enriched_at`)
      .order("created_at", { ascending: false });

    if (!error && data) {
      setProducts(data as ProductRow[]);
    }
    setLoading(false);
  };

  useEffect(() => {
    fetchProducts();
  }, []);

  useEffect(() => {
    const processingProducts = products.filter(p => 
      p.status && !['ready', 'failed'].includes(p.status)
    );

    if (processingProducts.length > 0) {
      const interval = setInterval(() => {
        fetchProducts();
      }, 5000);

      return () => clearInterval(interval);
    }
  }, [products]);

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-neutral-100">Product Publishing Dashboard</h2>
        <p className="text-sm text-neutral-400 mt-1">
          Manage and publish your verified products to WooCommerce.
        </p>
      </div>

      {loading && (
        <div className="space-y-4">
          {[1, 2, 3].map(i => (
            <div key={i} className="h-[120px] rounded-xl bg-neutral-900/40 animate-pulse" />
          ))}
        </div>
      )}

      {!loading && !products.length && (
        <div className="text-center py-12">
          <p className="text-neutral-400">No products yet. Upload some images to get started!</p>
        </div>
      )}

      <div className="space-y-4">
        {products.map((p) => {
          const isReady = (p.status || "").toLowerCase() === "ready";
          const isProcessing = p.status && !['ready', 'failed'].includes(p.status);
          
          const chipTone: "ready" | "uploaded" | "analyzing" | "enriching_analysis" | "enriching_specs" | "enriching_pricing" | "failed" = (() => {
            const s = (p.status || "").toLowerCase();
            if (s === "ready") return "ready";
            if (s === "uploaded") return "uploaded";
            if (s === "analyzing") return "analyzing";
            if (s === "enriching_analysis") return "enriching_analysis";
            if (s === "enriching_specs") return "enriching_specs";
            if (s === "enriching_pricing") return "enriching_pricing";
            if (s === "failed") return "failed";
            return "uploaded";
          })();

          const statusText = (() => {
            const s = (p.status || "").toLowerCase();
            if (s === "ready") return "ready";
            if (s === "analyzing") return "analyzing";
            if (s === "enriching_analysis") return "enriching data";
            if (s === "enriching_specs") return "getting specs";
            if (s === "enriching_pricing") return "finding prices";
            if (s === "failed") return "failed";
            return "uploaded";
          })();

          return (
            <div key={p.id} className="rounded-xl ring-1 ring-neutral-700/50 bg-gradient-to-br from-neutral-900/80 to-neutral-950/90 shadow-lg overflow-hidden">
              <div className="flex items-start justify-between gap-4 px-6 py-4 bg-neutral-800/30">
                <div className="min-w-0">
                  <div className="flex items-center gap-3">
                    <h3 className="text-lg font-semibold truncate text-neutral-100">{p.name || "Untitled product"}</h3>
                    <Badge tone={chipTone}>{statusText}</Badge>
                  </div>
                  <div className="text-sm text-neutral-400 mt-1">
                    {p.brand ? `${p.brand}` : "Unknown brand"}
                    {typeof p.ai_confidence === "number" && (
                      <> • AI {Math.round(p.ai_confidence)}%</>
                    )}
                    {p.item_condition && (
                      <> • {p.item_condition}</>
                    )}
                  </div>
                  <div className="text-xs text-neutral-500">Uploaded by Sean Conerly</div>
                  {isProcessing && p.current_step && (
                    <div className="text-xs text-blue-400 mt-1">{p.current_step}</div>
                  )}
                </div>

                <div className="shrink-0">
                  <button
                    onClick={() =>
                      setExpanded((prev) => ({ ...prev, [p.id]: !prev[p.id] }))
                    }
                    disabled={!isReady}
                    className={`px-4 py-2 rounded-lg border text-sm font-medium transition ${
                      !isReady 
                        ? 'opacity-50 cursor-not-allowed border-neutral-700 bg-neutral-800/50 text-neutral-500' 
                        : 'border-neutral-600 hover:border-neutral-500 bg-neutral-800/70 hover:bg-neutral-700/70 text-neutral-200'
                    }`}
                  >
                    {expanded[p.id] ? "Hide Details" : isReady ? "View Details" : "Processing..."}
                  </button>
                </div>
              </div>

              {expanded[p.id] && isReady && (
                <div className="px-6 pb-6">
                  <ExpandedResults product={p} onUpdate={fetchProducts} />
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}