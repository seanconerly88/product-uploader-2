"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { supabase } from "@/lib/supabase/client";
import { useProducts } from "@/lib/supabase/hooks";
import { MainLayout } from "@/components/main-layout";
import { ITEM_CONDITIONS } from "@/lib/types";

type Product = {
  id: string;
  user_id?: string;
  name: string | null;
  brand: string | null;
  model: string | null;
  category: string | null;
  ai_confidence: number | null;
  description: string | null;
  key_features: string[] | null;
  technical_specs?: any | null;
  dimensions?: any | null;
  status: string | null;
  current_phase: number | null;
  item_condition?: string | null;
  condition_details?: string | null;
  sku?: string | null;
  shipping_class?: string | null;
  seo_title?: string | null;
  meta_description?: string | null;
  url_slug?: string | null;
  keywords?: string[] | null;
  created_at?: string;
  updated_at?: string;
  thumbnailUrl?: string | null;
  primaryImageUrl?: string | null;
  year_released?: string | null;
  woocommerce_category_id?: number | null;
  manufacturer?: string | null;
  upc?: string | null;
  item_number?: string | null;
  product_description?: string | null;
  width_inches?: number | null;
  height_inches?: number | null;
  depth_inches?: number | null;
  weight_lbs?: number | null;
  compliance_data?: any;
  documentation_data?: any;
  visual_content_needs?: any;
  analysis_metadata?: any;
  error_message?: string | null;
  published_at?: string | null;
  msrp?: number | null;
  amazon_price?: number | null;
  ebay_price?: number | null;
  selling_price?: number | null;
  amazon_url?: string | null;
  amazon_search_results_url?: string | null;
  ebay_url?: string | null;
  ebay_search_results_url?: string | null;
  seo_keywords?: string[] | null;
};

type ProductImage = {
  id: string;
  product_id: string;
  storage_path: string;
  file_name: string;
  is_primary: boolean;
  created_at?: string;
  image_url?: string;
};

type MarketResearchData = {
  id: string;
  product_id: string;
  amazon_price: number | null;
  amazon_url: string | null;
  ebay_price: number | null;
  ebay_url: string | null;
  msrp: number | null;
  selling_price: number | null;
  amazon_prime_available: boolean | null;
  amazon_rating: number | null;
  amazon_review_count: number | null;
  ebay_new_price_min: number | null;
  ebay_new_price_max: number | null;
  ebay_used_price_min: number | null;
  ebay_used_price_max: number | null;
  ebay_recent_sold_average: number | null;
  created_at?: string;
  updated_at?: string;
};

type SEOAnalysisData = {
  id: string;
  product_id: string;
  seo_title: string | null;
  url_slug: string | null;
  meta_description: string | null;
  keywords: string[] | null;
  tags: string[] | null;
  created_at?: string;
  updated_at?: string;
};

type ProductAnalysisData = {
  id: string;
  product_id: string;
  product_name: string;
  model: string | null;
  confidence: number | null;
  item_condition: string;
  condition_details: string | null;
  created_at?: string;
  updated_at?: string;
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

function MarketResearch({ 
  product, 
  sellingPrice, 
  onSellingPriceChange 
}: { 
  product: Product; 
  sellingPrice: string;
  onSellingPriceChange: (value: string) => void;
}) {
  const hasMarketData = product.msrp || product.amazon_price || product.ebay_price || product.selling_price;

  if (!hasMarketData) {
    return (
      <div className="rounded-lg ring-1 ring-neutral-800 bg-neutral-900/40 p-4 text-center">
        <p className="text-sm text-neutral-400">No market research data available yet</p>
      </div>
    );
  }

  return (
    <div className="rounded-lg ring-1 ring-neutral-800 bg-neutral-900/40 p-4">
      <div className="grid grid-cols-2 gap-4">
        <div>
          <FieldRow 
            label="Amazon Link" 
            value={product.amazon_search_results_url ? (
              <a href={product.amazon_search_results_url} target="_blank" rel="noopener noreferrer" className="text-orange-400 hover:underline text-xs">
                View on Amazon
              </a>
            ) : "—"}
          />
          <FieldRow 
            label="eBay Link" 
            value={product.ebay_search_results_url ? (
              <a href={product.ebay_search_results_url} target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:underline text-xs">
                View on eBay
              </a>
            ) : "—"}
          />
        </div>
        <div>
          <div className="grid grid-cols-12 gap-3 py-1.5">
            <div className="col-span-4 text-neutral-400 text-sm font-semibold flex items-center gap-2">
              Selling Price ($)
            </div>
            <div className="col-span-8">
              <input
                type="number"
                step="0.01"
                value={sellingPrice}
                onChange={(e) => onSellingPriceChange(e.target.value)}
                className="w-full px-3 py-1.5 bg-neutral-800 border border-neutral-700 rounded text-neutral-100 text-sm"
                placeholder="0.00"
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function EditableDescription({ 
  description, 
  onDescriptionChange 
}: { 
  description: string; 
  onDescriptionChange: (value: string) => void;
}) {
  return (
    <textarea
      value={description}
      onChange={(e) => onDescriptionChange(e.target.value)}
      className="w-full px-3 py-2 bg-neutral-800 border border-neutral-700 rounded-md text-neutral-100 text-sm h-24 resize-none"
      placeholder="Enter product description..."
    />
  );
}

function SEOAnalysis({ 
  product, 
  seoTitle, 
  metaDescription, 
  onSeoTitleChange, 
  onMetaDescriptionChange 
}: { 
  product: Product; 
  seoTitle: string;
  metaDescription: string;
  onSeoTitleChange: (value: string) => void;
  onMetaDescriptionChange: (value: string) => void;
}) {
  const seoData = {
    seo_title: product.seo_title,
    meta_description: product.meta_description,
    url_slug: product.url_slug,
    keywords: product.seo_keywords || product.keywords,
    tags: product.keywords
  };
  
  const hasSeoData = seoData.seo_title || seoData.meta_description || seoData.url_slug || (seoData.keywords && seoData.keywords.length > 0);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <SectionTitle>SEO Analysis</SectionTitle>
      </div>
      
      {hasSeoData ? (
        <div className="rounded-lg ring-1 ring-neutral-800 bg-neutral-900/40 p-4 space-y-3">
          <div>
            <label className="text-xs text-neutral-400 uppercase tracking-wide">SEO Title</label>
            <textarea
              value={seoTitle}
              onChange={(e) => onSeoTitleChange(e.target.value)}
              className="w-full mt-1 px-3 py-2 bg-neutral-800 border border-neutral-700 rounded-md text-neutral-100 text-sm h-16 resize-none"
              placeholder="Enter SEO title..."
            />
            <div className="text-xs text-neutral-400 mt-1">{seoTitle?.length || 0}/60</div>
          </div>
          
          <div>
            <label className="text-xs text-neutral-400 uppercase tracking-wide">URL Slug</label>
            <div className="text-sm text-neutral-100 bg-neutral-800/50 p-2 rounded mt-1 font-mono">
              {seoData.url_slug}
            </div>
          </div>
          
          <div>
            <label className="text-xs text-neutral-400 uppercase tracking-wide">Meta Description</label>
            <textarea
              value={metaDescription}
              onChange={(e) => onMetaDescriptionChange(e.target.value)}
              className="w-full mt-1 px-3 py-2 bg-neutral-800 border border-neutral-700 rounded-md text-neutral-100 text-sm h-20 resize-none"
              placeholder="Enter meta description..."
            />
            <div className="text-xs text-neutral-400 mt-1">{metaDescription?.length || 0}/160</div>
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

function Badge({ tone = "ready", children }: { tone?: "ready" | "uploaded" | "analyzing" | "enriching_analysis" | "enriching_specs" | "enriching_pricing" | "failed" | "processing" | "completed"; children: React.ReactNode }) {
  const map: Record<string, string> = {
    ready: "bg-emerald-900/40 text-emerald-300 ring-1 ring-emerald-700/40",
    uploaded: "bg-sky-900/30 text-sky-300 ring-1 ring-sky-700/40",
    analyzing: "bg-amber-900/30 text-amber-300 ring-1 ring-amber-700/40",
    enriching_analysis: "bg-indigo-900/30 text-indigo-300 ring-1 ring-indigo-700/40",
    enriching_specs: "bg-purple-900/30 text-purple-300 ring-1 ring-purple-700/40", 
    enriching_pricing: "bg-blue-900/30 text-blue-300 ring-1 ring-blue-700/40",
    processing: "bg-amber-900/30 text-amber-300 ring-1 ring-amber-700/40",
    completed: "bg-emerald-900/40 text-emerald-300 ring-1 ring-emerald-700/40",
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
            className={`relative aspect-[4/3] rounded-md overflow-hidden ring-1 ring-neutral-800 bg-white ${img.is_primary ? "col-span-2 md:col-span-2 lg:col-span-2" : ""}`}
            title={img.is_primary ? "Primary image" : undefined}
          >
            <img
              src={img.image_url}
              alt="Product"
              className="absolute inset-0 w-full h-full object-contain"
              onError={(e) => {
                e.currentTarget.style.display = 'none'
              }}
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

function ExpandedResults({ product, onUpdate, onPublish, onRetryProcessing }: { product: Product; onUpdate: () => void; onPublish: (productId: string) => Promise<void>; onRetryProcessing: (productId: string) => Promise<void>; }) {
  const [images, setImages] = useState<ProductImage[]>([]);
  const [loadingImages, setLoadingImages] = useState<boolean>(false);
  
  const [condition, setCondition] = useState(product.item_condition || 'New');
  const [conditionDetails, setConditionDetails] = useState(product.condition_details || '');
  const [sku, setSku] = useState(product.sku || '');
  const [shippingClass, setShippingClass] = useState(product.shipping_class || '');
  const [model, setModel] = useState(product.model || '');
  const [sellingPrice, setSellingPrice] = useState(product.selling_price?.toString() || '');
  const [description, setDescription] = useState(product.description || '');
  const [seoTitle, setSeoTitle] = useState(product.seo_title || '');
  const [metaDescription, setMetaDescription] = useState(product.meta_description || '');
  
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [isRetrying, setIsRetrying] = useState<boolean>(false);

  const originalValues = useRef({
    condition: product.item_condition || 'New',
    conditionDetails: product.condition_details || '',
    sku: product.sku || '',
    shippingClass: product.shipping_class || '',
    model: product.model || '',
    sellingPrice: product.selling_price?.toString() || '',
    description: product.description || '',
    seoTitle: product.seo_title || '',
    metaDescription: product.meta_description || ''
  });

  const isDirty = useMemo(() => {
    return (
      condition !== originalValues.current.condition ||
      conditionDetails !== originalValues.current.conditionDetails ||
      sku !== originalValues.current.sku ||
      shippingClass !== originalValues.current.shippingClass ||
      model !== originalValues.current.model ||
      sellingPrice !== originalValues.current.sellingPrice ||
      description !== originalValues.current.description ||
      seoTitle !== originalValues.current.seoTitle ||
      metaDescription !== originalValues.current.metaDescription
    );
  }, [condition, conditionDetails, sku, shippingClass, model, sellingPrice, description, seoTitle, metaDescription]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      setLoadingImages(true);
      const { data, error } = await supabase
        .from("product_images")
        .select("id, product_id, storage_path, file_name, is_primary, created_at, image_url")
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

  // Sync local state with product changes from realtime updates
  useEffect(() => {
    // Only update editable fields if user hasn't made unsaved changes (to preserve their work)
    if (!isDirty) {
      setCondition(product.item_condition || 'New');
      setConditionDetails(product.condition_details || '');
      setSku(product.sku || '');
      setShippingClass(product.shipping_class || '');
      setModel(product.model || '');
      setSellingPrice(product.selling_price?.toString() || '');
      setDescription(product.description || '');
      setSeoTitle(product.seo_title || '');
      setMetaDescription(product.meta_description || '');
      
      // Update original values ref to match new product data
      originalValues.current = {
        condition: product.item_condition || 'New',
        conditionDetails: product.condition_details || '',
        sku: product.sku || '',
        shippingClass: product.shipping_class || '',
        model: product.model || '',
        sellingPrice: product.selling_price?.toString() || '',
        description: product.description || '',
        seoTitle: product.seo_title || '',
        metaDescription: product.meta_description || ''
      };
    }
  }, [product, isDirty]);

  const handleSave = async () => {
    setSaveStatus('saving');
    
    console.log('💾 [SAVE] Starting save process');
    console.log('💾 [SAVE] Current sellingPrice state:', sellingPrice);
    console.log('💾 [SAVE] Original sellingPrice value:', originalValues.current.sellingPrice);
    
    try {
      // Fetch latest product data to avoid overwriting server updates
      const { data: latestProduct, error: fetchError } = await supabase
        .from('products')
        .select('*')
        .eq('id', product.id)
        .single();
      
      if (fetchError) {
        console.error('Failed to fetch latest product:', fetchError);
        setSaveStatus('idle');
        return;
      }
      
      console.log('💾 [SAVE] Latest product selling_price from DB:', latestProduct?.selling_price);
      
      // Build update object with only fields that user actually edited
      const updates: any = {};
      
      if (condition !== originalValues.current.condition) {
        updates.item_condition = condition;
      }
      if (conditionDetails !== originalValues.current.conditionDetails) {
        updates.condition_details = conditionDetails;
      }
      if (sku !== originalValues.current.sku) {
        updates.sku = sku;
      }
      if (shippingClass !== originalValues.current.shippingClass) {
        updates.shipping_class = shippingClass;
      }
      if (model !== originalValues.current.model) {
        updates.model = model;
      }
      if (sellingPrice !== originalValues.current.sellingPrice) {
        const priceValue = sellingPrice ? parseFloat(sellingPrice) : null;
        updates.selling_price = priceValue;
        console.log('💾 [SAVE] Selling price changed! Will save:', priceValue);
      } else {
        console.log('💾 [SAVE] Selling price unchanged, skipping');
      }
      if (description !== originalValues.current.description) {
        updates.description = description;
      }
      if (seoTitle !== originalValues.current.seoTitle) {
        updates.seo_title = seoTitle;
      }
      if (metaDescription !== originalValues.current.metaDescription) {
        updates.meta_description = metaDescription;
      }
      
      console.log('💾 [SAVE] Updates to save:', updates);
      
      // Save via API route with proper authentication
      const response = await fetch(`/api/products/${product.id}/save`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(updates),
      });

      if (response.ok) {
        const { product: savedProduct } = await response.json();
        console.log('💾 [SAVE] Save successful!');
        setSaveStatus('saved');
        
        // Sync local state with latest server data (includes both user edits and server updates)
        const finalProduct = { ...latestProduct, ...updates };
        console.log('💾 [SAVE] Final product selling_price:', finalProduct.selling_price);
        
        // Sync all editable fields
        setCondition(finalProduct.item_condition || 'New');
        setConditionDetails(finalProduct.condition_details || '');
        setSku(finalProduct.sku || '');
        setShippingClass(finalProduct.shipping_class || '');
        setModel(finalProduct.model || '');
        const finalSellingPrice = finalProduct.selling_price?.toString() || '';
        console.log('💾 [SAVE] Setting sellingPrice state to:', finalSellingPrice);
        setSellingPrice(finalSellingPrice);
        setDescription(finalProduct.description || '');
        setSeoTitle(finalProduct.seo_title || '');
        setMetaDescription(finalProduct.meta_description || '');
        
        // Update original values to reflect final saved state (all editable fields)
        originalValues.current = {
          condition: finalProduct.item_condition || 'New',
          conditionDetails: finalProduct.condition_details || '',
          sku: finalProduct.sku || '',
          shippingClass: finalProduct.shipping_class || '',
          model: finalProduct.model || '',
          sellingPrice: finalProduct.selling_price?.toString() || '',
          description: finalProduct.description || '',
          seoTitle: finalProduct.seo_title || '',
          metaDescription: finalProduct.meta_description || ''
        };
        
        console.log('💾 [SAVE] Updated originalValues.current.sellingPrice to:', originalValues.current.sellingPrice);
        
        // Reset save status immediately so publish button re-enables
        setTimeout(() => setSaveStatus('idle'), 1500);
        
        // Force re-render to update isDirty calculation
        onUpdate();
      } else {
        const errorData = await response.json();
        console.error('❌ [SAVE] Failed to save product:', errorData);
        setSaveStatus('idle');
      }
    } catch (error) {
      console.error('❌ [SAVE] Exception during save:', error);
      setSaveStatus('idle');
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
              <div className="grid grid-cols-12 gap-3 py-1.5">
                <div className="col-span-4 text-neutral-400 text-sm font-semibold flex items-center gap-2">
                  Model
                </div>
                <div className="col-span-8">
                  <input
                    type="text"
                    value={model}
                    onChange={(e) => setModel(e.target.value)}
                    className="w-full px-3 py-1.5 bg-neutral-800 border border-neutral-700 rounded text-neutral-100 text-sm"
                    placeholder="Enter model..."
                  />
                </div>
              </div>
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
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-neutral-400 uppercase tracking-wide">Item Condition</label>
                  <select
                    value={condition}
                    onChange={(e) => setCondition(e.target.value)}
                    className="w-full mt-1 px-3 py-2 bg-neutral-800 border border-neutral-700 rounded-md text-neutral-100 text-sm"
                  >
                    <option value="New">New</option>
                    <option value="Like New">Like New</option>
                    <option value="Very Good">Very Good</option>
                    <option value="Good">Good</option>
                    <option value="Acceptable">Acceptable</option>
                    <option value="For Parts">For Parts</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-neutral-400 uppercase tracking-wide">SKU</label>
                  <input
                    type="text"
                    value={sku}
                    onChange={(e) => setSku(e.target.value)}
                    className="w-full mt-1 px-3 py-2 bg-neutral-800 border border-neutral-700 rounded-md text-neutral-100 text-sm"
                    placeholder="Enter SKU..."
                  />
                </div>
              </div>
              <div>
                <label className="text-xs text-neutral-400 uppercase tracking-wide">Condition Details</label>
                <textarea
                  value={conditionDetails}
                  onChange={(e) => setConditionDetails(e.target.value)}
                  className="w-full mt-1 px-3 py-2 bg-neutral-800 border border-neutral-700 rounded-md text-neutral-100 text-sm min-h-[5rem] resize-none"
                  placeholder="Enter condition details..."
                />
              </div>
              <div>
                <label className="text-xs text-neutral-400 uppercase tracking-wide">Shipping Class</label>
                <select
                  value={shippingClass}
                  onChange={(e) => setShippingClass(e.target.value)}
                  className="w-full mt-1 px-3 py-2 bg-neutral-800 border border-neutral-700 rounded-md text-neutral-100 text-sm"
                >
                  <option value="">No shipping class</option>
                  <option value="Heavy">Heavy</option>
                  <option value="Local Pickup">Local Pickup</option>
                  <option value="NO FLAT RATE">NO FLAT RATE</option>
                </select>
              </div>
            </div>
          </div>

          <div className="space-y-2">
            <SectionTitle>Market Research</SectionTitle>
            <MarketResearch 
              product={product} 
              sellingPrice={sellingPrice}
              onSellingPriceChange={setSellingPrice}
            />
          </div>

          <div className="space-y-2">
            <SectionTitle>Description</SectionTitle>
            <div className="rounded-lg ring-1 ring-neutral-800 bg-neutral-900/40 p-4">
              <EditableDescription 
                description={description}
                onDescriptionChange={setDescription}
              />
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

          <SEOAnalysis 
            product={product} 
            seoTitle={seoTitle}
            metaDescription={metaDescription}
            onSeoTitleChange={setSeoTitle}
            onMetaDescriptionChange={setMetaDescription}
          />

          <div className="space-y-2">
            <SectionTitle>Actions</SectionTitle>
            <div className="rounded-lg ring-1 ring-neutral-800 bg-neutral-900/40 p-4 space-y-3">
              <button
                type="button"
                className="w-full px-4 py-2 rounded-md bg-blue-600 hover:bg-blue-500 text-white text-sm font-medium transition disabled:bg-blue-800 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                onClick={handleSave}
                disabled={!isDirty || saveStatus === 'saving'}
              >
                {saveStatus === 'saving' && (
                  <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                )}
                {saveStatus === 'saved' && (
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                )}
                {saveStatus === 'saving' ? 'Saving...' : saveStatus === 'saved' ? 'Saved!' : isDirty ? 'Save Changes' : 'No Changes'}
              </button>
              
              <button
                type="button"
                className="w-full px-4 py-2 rounded-md bg-violet-600 hover:bg-violet-500 text-white text-sm font-medium transition disabled:bg-violet-800 disabled:cursor-not-allowed disabled:opacity-50"
                onClick={async () => {
                  await onPublish(product.id);
                }}
                disabled={isDirty || saveStatus === 'saving'}
                title={isDirty ? 'Please save changes before publishing' : ''}
              >
                {isDirty ? 'Save Before Publishing' : 'Publish to WooCommerce'}
              </button>
              
              <button
                type="button"
                className="w-full px-4 py-2 rounded-md bg-orange-600 hover:bg-orange-500 text-white text-sm font-medium transition disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                onClick={async () => {
                  setIsRetrying(true);
                  try {
                    await onRetryProcessing(product.id);
                  } finally {
                    setIsRetrying(false);
                  }
                }}
                disabled={isRetrying}
              >
                {isRetrying && (
                  <svg className="animate-spin h-4 w-4" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                    <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                    <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                  </svg>
                )}
                {isRetrying ? 'Retrying...' : 'Retry Processing'}
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { products: realtimeProducts, loading } = useProducts();
  const [expanded, setExpanded] = useState<Record<string, boolean>>({});
  
  const [activeTab, setActiveTab] = useState<'processing' | 'published'>('processing');
  const [selectedProducts, setSelectedProducts] = useState<Set<string>>(new Set());
  const [publishedProducts, setPublishedProducts] = useState<Array<Product & { publishedAt: string }>>([]);
  const [isPublishing, setIsPublishing] = useState(false);

  const [deletedProducts, setDeletedProducts] = useState<Set<string>>(() => {
    if (typeof window !== 'undefined') {
      const stored = localStorage.getItem('deletedProducts');
      return stored ? new Set(JSON.parse(stored)) : new Set();
    }
    return new Set();
  });
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const products = realtimeProducts as Product[];
  
  const processingStatuses = ['uploaded', 'processing', 'phase_1', 'phase_2', 'phase_3', 'phase_4', 'completed', 'error', 'failed'];
  const processingProducts = products.filter(p => 
    p.status && processingStatuses.includes(p.status) && !publishedProducts.some(pub => pub.id === p.id) && !deletedProducts.has(p.id)
  );
  const currentProducts = activeTab === 'processing' ? processingProducts : publishedProducts;

  useEffect(() => {
    const loadPublishedProducts = () => {
      const published = products
        .filter(p => p.status === 'published' && p.published_at)
        .map(p => ({
          ...p,
          publishedAt: p.published_at!
        }));
      setPublishedProducts(published);
    };

    loadPublishedProducts();
  }, [products]);

  const refreshProduct = async () => {
  };

  const toggleProductSelection = (productId: string) => {
    setSelectedProducts(prev => {
      const newSet = new Set(prev);
      if (newSet.has(productId)) {
        newSet.delete(productId);
      } else {
        newSet.add(productId);
      }
      return newSet;
    });
  };

  const toggleSelectAll = () => {
    if (selectedProducts.size === processingProducts.length) {
      setSelectedProducts(new Set());
    } else {
      setSelectedProducts(new Set(processingProducts.map(p => p.id)));
    }
  };

  const publishToWooCommerce = async () => {
    if (selectedProducts.size === 0) return;
    
    setIsPublishing(true);
    
    const productsToPublish = processingProducts.filter(p => selectedProducts.has(p.id));
    
    for (const product of productsToPublish) {
      await publishSingleProduct(product.id);
    }
    
    setSelectedProducts(new Set());
    setIsPublishing(false);
  };

  const publishSingleProduct = async (productId: string) => {
    const product = processingProducts.find(p => p.id === productId);
    if (!product) return;
    
    setIsPublishing(true);
    
    try {
      const { data: images } = await supabase
        .from('product_images')
        .select('image_url')
        .eq('product_id', productId)
        .order('is_primary', { ascending: false });

      const imageUrls = images?.map(img => img.image_url) || [];

      const publishData = {
        platform: 'wordpress',
        data: {
          title: product.seo_title || product.name || 'Untitled Product',
          description: product.description || '',
          price: product.selling_price || product.msrp || 0,
          sku: product.sku || '',
          condition: product.item_condition || 'New',
          conditionDetails: product.condition_details || '',
          brand: product.brand || '',
          categories: product.category ? [product.category] : [],
          tags: product.keywords || [],
          images: imageUrls,
          specifications: {},
          stockQuantity: 1,
          status: 'draft',
          shippingClass: product.shipping_class || ''
        }
      };

      const response = await fetch('/api/publish', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(publishData)
      });

      if (!response.ok) {
        throw new Error('Failed to publish to WooCommerce');
      }

      const result = await response.json();

      if (result.success) {
        const publishedAt = new Date().toISOString();
        
        await supabase
          .from('products')
          .update({ 
            status: 'published',
            published_at: publishedAt,
            woocommerce_id: result.productId,
            woocommerce_url: result.productUrl
          })
          .eq('id', productId);

        console.log(`✅ Product published to WooCommerce as DRAFT: ${result.productUrl}`);
        
        // Immediately move product to Published tab
        const publishedProduct = {
          ...product,
          status: 'published',
          published_at: publishedAt,
          publishedAt: publishedAt,
          woocommerce_id: result.productId,
          woocommerce_url: result.productUrl
        };
        
        setPublishedProducts(prev => [...prev, publishedProduct]);
        setActiveTab('published');
      }
    } catch (error) {
      console.error('Error publishing product:', error);
      alert('Failed to publish product to WooCommerce. Please check your credentials and try again.');
    } finally {
      setIsPublishing(false);
    }
  };

  const retryProcessing = async (productId: string) => {
    try {
      console.log('🔄 [RETRY] Starting retry processing for product:', productId);
      
      const response = await fetch(`/api/products/${productId}/retry`, {
        method: 'POST'
      });
      
      if (response.ok) {
        console.log('✅ [RETRY] Retry processing started successfully');
        refreshProduct();
      } else {
        const errorData = await response.json();
        console.error('❌ [RETRY] Failed to retry processing:', errorData);
      }
    } catch (error) {
      console.error('❌ [RETRY] Exception during retry:', error);
    }
  };

  const handleDeleteProducts = () => {
    if (selectedProducts.size === 0) return;
    setShowDeleteConfirm(true);
  };

  const confirmDelete = () => {
    const newDeletedProducts = new Set([...deletedProducts, ...selectedProducts]);
    setDeletedProducts(newDeletedProducts);
    
    if (typeof window !== 'undefined') {
      localStorage.setItem('deletedProducts', JSON.stringify([...newDeletedProducts]));
    }
    
    setSelectedProducts(new Set());
    setShowDeleteConfirm(false);
  };

  const cancelDelete = () => {
    setShowDeleteConfirm(false);
  };

  if (loading) {
    return (
      <MainLayout>
        <div className="container mx-auto px-4 py-8">
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-semibold text-neutral-100">Product Dashboard</h2>
              <p className="text-sm text-neutral-400 mt-1">
                Your AI-powered product research and listing automation.
              </p>
            </div>
            <div className="space-y-4">
              {[1, 2, 3].map(i => (
                <div key={i} className="h-[120px] rounded-xl bg-neutral-900/40 animate-pulse" />
              ))}
            </div>
          </div>
        </div>
      </MainLayout>
    );
  }

  return (
    <MainLayout>
      <div className="container mx-auto px-4 py-8">
        <div className="space-y-6">
          <div>
            <h2 className="text-xl font-semibold text-neutral-100">Product Dashboard</h2>
            <p className="text-sm text-neutral-400 mt-1">
              Your AI-powered product research and listing automation.
            </p>
          </div>

          <div className="border-b border-neutral-700">
            <nav className="-mb-px flex space-x-8">
              <button
                onClick={() => setActiveTab('processing')}
                className={`py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === 'processing'
                    ? 'border-blue-500 text-blue-400'
                    : 'border-transparent text-neutral-400 hover:text-neutral-300 hover:border-neutral-300'
                }`}
              >
                Processing ({processingProducts.length})
              </button>
              <button
                onClick={() => setActiveTab('published')}
                className={`py-2 px-1 border-b-2 font-medium text-sm ${
                  activeTab === 'published'
                    ? 'border-blue-500 text-blue-400'
                    : 'border-transparent text-neutral-400 hover:text-neutral-300 hover:border-neutral-300'
                }`}
              >
                Published ({publishedProducts.length})
              </button>
            </nav>
          </div>

          {activeTab === 'processing' && processingProducts.length > 0 && (
            <div className="flex items-center gap-3">
              <button
                onClick={toggleSelectAll}
                className="px-3 py-2 text-sm bg-neutral-700 hover:bg-neutral-600 text-neutral-200 rounded-md transition"
              >
                {selectedProducts.size === processingProducts.length ? 'Uncheck All' : 'Check All'}
              </button>
              <button
                onClick={publishToWooCommerce}
                disabled={selectedProducts.size === 0 || isPublishing}
                className="px-4 py-2 text-sm bg-violet-600 hover:bg-violet-500 disabled:bg-neutral-600 disabled:cursor-not-allowed text-white rounded-md transition"
              >
                {isPublishing ? 'Publishing...' : `Publish to WooCommerce (${selectedProducts.size})`}
              </button>
              <button
                onClick={handleDeleteProducts}
                disabled={selectedProducts.size === 0}
                className="px-4 py-2 text-sm bg-red-600 hover:bg-red-500 disabled:bg-neutral-600 disabled:cursor-not-allowed text-white rounded-md transition"
              >
                Delete ({selectedProducts.size})
              </button>
            </div>
          )}

          {!currentProducts.length && (
            <div className="text-center py-12">
              <p className="text-neutral-400">
                {activeTab === 'processing' 
                  ? "No products in processing. Upload some images to get started!" 
                  : "No published products yet. Select products from Processing tab and publish them."}
              </p>
            </div>
          )}

          <div className="space-y-4">
            {activeTab === 'processing' && currentProducts.map((product) => {
              const isCompleted = product.status?.toLowerCase() === "completed";
              const isProcessing = product.status && !['completed', 'error'].includes(product.status);
              
              const chipTone: "ready" | "uploaded" | "analyzing" | "enriching_analysis" | "enriching_specs" | "enriching_pricing" | "failed" | "processing" | "completed" = (() => {
                const s = (product.status || "").toLowerCase();
                if (s === "completed") return "completed";
                if (s === "uploading") return "uploaded";
                if (s === "processing") return "processing";
                if (s.includes("phase_1")) return "analyzing";
                if (s.includes("phase_2")) return "enriching_pricing";
                if (s.includes("phase_3")) return "enriching_specs";
                if (s.includes("phase_4")) return "enriching_analysis";
                if (s === "error") return "failed";
                return "uploaded";
              })();

              const statusText = (() => {
                const s = (product.status || "").toLowerCase();
                if (s === "completed") return "ready";
                if (s === "processing") return "analyzing";
                if (s.includes("phase_1")) return "analyzing product";
                if (s.includes("phase_2")) return "researching prices";
                if (s.includes("phase_3")) return "generating content";
                if (s.includes("phase_4")) return "finalizing";
                if (s === "error") return "failed";
                return "uploaded";
              })();

              return (
                <div key={product.id} className="rounded-xl ring-1 ring-neutral-700/50 bg-gradient-to-br from-neutral-900/80 to-neutral-950/90 shadow-lg overflow-hidden relative">
                  <div className="absolute top-4 left-4 z-10">
                    <input
                      type="checkbox"
                      checked={selectedProducts.has(product.id)}
                      onChange={() => toggleProductSelection(product.id)}
                      onClick={(e) => e.stopPropagation()}
                      className="w-4 h-4 text-violet-600 bg-neutral-700 border-neutral-600 rounded focus:ring-violet-500 focus:ring-2"
                    />
                  </div>
                  <div 
                    className={`flex items-start justify-between gap-4 px-6 py-4 bg-neutral-800/30 pl-12 ${isCompleted ? 'cursor-pointer hover:bg-neutral-800/50 transition-colors' : ''}`}
                    onClick={() => {
                      if (isCompleted) {
                        setExpanded(prev => ({ ...prev, [product.id]: !prev[product.id] }));
                      }
                    }}
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-3 mb-2">
                        <h3 className="text-lg font-semibold truncate text-neutral-100">
                          {product.name || "Untitled product"}
                        </h3>
                        <Badge tone={chipTone}>{statusText}</Badge>
                      </div>
                      
                      <div className="text-sm text-neutral-400">
                        {product.brand && product.model ? (
                          <span>{product.brand} {product.model}</span>
                        ) : (
                          <span>{product.brand || product.model || "Processing..."}</span>
                        )}
                        {product.category && (
                          <span className="ml-2 text-neutral-500">• {product.category}</span>
                        )}
                        {product.upc && (
                          <span className="ml-2 text-neutral-500">• UPC: {product.upc}</span>
                        )}
                      </div>
                      
                      {product.ai_confidence && (
                        <div className="text-xs text-neutral-500 mt-1">
                          AI Confidence: {Math.round(product.ai_confidence)}%
                        </div>
                      )}

                      {isCompleted && (product.amazon_search_results_url || product.ebay_search_results_url) && (
                        <div className="flex flex-wrap gap-2 mt-2">
                          {product.amazon_search_results_url && (
                            <a
                              href={product.amazon_search_results_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-1 bg-orange-900/20 text-orange-300 hover:bg-orange-900/40 rounded text-xs border border-orange-900/30 hover:border-orange-900/50 transition-colors"
                            >
                              🔍 Amazon Search
                            </a>
                          )}
                          {product.ebay_search_results_url && (
                            <a
                              href={product.ebay_search_results_url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2 py-1 bg-blue-900/20 text-blue-300 hover:bg-blue-900/40 rounded text-xs border border-blue-900/30 hover:border-blue-900/50 transition-colors"
                            >
                              🔍 eBay Search
                            </a>
                          )}
                        </div>
                      )}

                      {isCompleted && (product.sku || product.item_condition || product.shipping_class) && (
                        <div className="text-xs text-neutral-400 space-y-1 mt-3">
                          {(product.sku || product.item_condition) && (
                            <div>
                              {product.sku && <span className="text-neutral-200">{product.sku}</span>}
                              {product.sku && product.item_condition && <span> - </span>}
                              {product.item_condition && <span className="text-neutral-200 capitalize">{product.item_condition}</span>}
                            </div>
                          )}
                          {product.shipping_class && (
                            <div>
                              <span className="text-neutral-400">Shipping: </span>
                              <span className="text-neutral-200">{product.shipping_class}</span>
                            </div>
                          )}
                        </div>
                      )}

                      {isCompleted && ((product.key_features?.length || 0) > 0 || product.technical_specs || product.dimensions) && (
                        <div className="mt-3 space-y-2">
                          {(product.key_features?.length || 0) > 0 && (
                            <div className="text-xs">
                              <span className="text-neutral-400">Features:</span>
                              <span className="text-neutral-200 ml-1">
                                {product.key_features?.slice(0, 2).join(", ")}
                                {(product.key_features?.length || 0) > 2 && ` (+${(product.key_features?.length || 0) - 2} more)`}
                              </span>
                            </div>
                          )}
                          
                          {product.dimensions && (() => {
                            try {
                              const dims = typeof product.dimensions === 'string' ? JSON.parse(product.dimensions) : product.dimensions;
                              const width = dims?.width || dims?.Width || dims?.width_inches;
                              const height = dims?.height || dims?.Height || dims?.height_inches;
                              const depth = dims?.depth || dims?.Depth || dims?.depth_inches;
                              
                              if (width || height || depth) {
                                return (
                                  <div className="text-xs">
                                    <span className="text-neutral-400">Dimensions:</span>
                                    <span className="text-neutral-200 ml-1">
                                      {[
                                        width && `W: ${typeof width === 'number' ? width + '"' : width}`,
                                        height && `H: ${typeof height === 'number' ? height + '"' : height}`,
                                        depth && `D: ${typeof depth === 'number' ? depth + '"' : depth}`
                                      ].filter(Boolean).join(", ")}
                                    </span>
                                  </div>
                                );
                              }
                            } catch (error) {
                              console.warn('Failed to parse dimensions:', error);
                            }
                            return null;
                          })()}
                          
                          {product.technical_specs && (() => {
                            try {
                              const specs = typeof product.technical_specs === 'string' ? JSON.parse(product.technical_specs) : product.technical_specs;
                              const keySpecs = Object.entries(specs || {}).slice(0, 2);
                              
                              if (keySpecs.length > 0) {
                                return (
                                  <div className="text-xs">
                                    <span className="text-neutral-400">Specs:</span>
                                    <span className="text-neutral-200 ml-1">
                                      {keySpecs.map(([key, value]) => `${key}: ${value}`).join(", ")}
                                      {Object.keys(specs || {}).length > 2 && ` (+${Object.keys(specs).length - 2} more)`}
                                    </span>
                                  </div>
                                );
                              }
                            } catch (error) {
                              console.warn('Failed to parse technical specs:', error);
                            }
                            return null;
                          })()}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center gap-3">
                      {product.thumbnailUrl && (
                        <img 
                          src={product.thumbnailUrl} 
                          alt="Product" 
                          className="w-16 h-16 object-contain rounded-md bg-white"
                          onError={(e) => {
                            e.currentTarget.style.display = 'none'
                          }}
                        />
                      )}
                      
                      {isCompleted && (
                        <div className="text-neutral-400">
                          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d={expanded[product.id] ? "M19 9l-7 7-7-7" : "M9 5l7 7-7 7"} />
                          </svg>
                        </div>
                      )}
                    </div>
                  </div>

                  {isProcessing && (
                    <div className="px-6 pb-4">
                      <div className="w-full bg-neutral-800 rounded-full h-2">
                        <div className="bg-blue-600 h-2 rounded-full animate-pulse" style={{ width: `${25 + (product.current_phase || 0) * 20}%` }} />
                      </div>
                      <div className="text-xs text-neutral-400 mt-1">
                        Phase {product.current_phase || 1} of 4 • {statusText}
                      </div>
                    </div>
                  )}

                  {expanded[product.id] && isCompleted && (
                    <ExpandedResults 
                      product={product} 
                      onUpdate={refreshProduct} 
                      onPublish={publishSingleProduct}
                      onRetryProcessing={retryProcessing}
                    />
                  )}
                </div>
              );
            })}
            
            {activeTab === 'published' && publishedProducts.map((product) => (
              <div key={product.id} className="rounded-xl ring-1 ring-neutral-700/50 bg-gradient-to-br from-neutral-900/80 to-neutral-950/90 shadow-lg overflow-hidden">
                <div className="flex items-start justify-between gap-4 px-6 py-4 bg-neutral-800/30">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="text-lg font-semibold truncate text-neutral-100">
                        {product.name || "Untitled product"}
                      </h3>
                      <Badge tone="completed">Published</Badge>
                    </div>
                    
                    <div className="text-sm text-neutral-400 mb-3">
                      Published on {new Date(product.publishedAt).toLocaleDateString()} at {new Date(product.publishedAt).toLocaleTimeString()}
                    </div>
                    
                    {(product.sku || product.item_condition || product.shipping_class) && (
                      <div className="text-sm text-neutral-400 space-y-1">
                        {(product.sku || product.item_condition) && (
                          <div>
                            {product.sku && <span className="text-neutral-200">{product.sku}</span>}
                            {product.sku && product.item_condition && <span> - </span>}
                            {product.item_condition && <span className="text-neutral-200 capitalize">{product.item_condition}</span>}
                          </div>
                        )}
                        {product.shipping_class && (
                          <div>
                            <span className="text-neutral-400">Shipping: </span>
                            <span className="text-neutral-200">{product.shipping_class}</span>
                          </div>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    {product.thumbnailUrl && (
                      <img 
                        src={product.thumbnailUrl} 
                        alt="Product" 
                        className="w-16 h-16 object-cover rounded-md bg-neutral-900"
                      />
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {showDeleteConfirm && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-neutral-900 border border-neutral-700 rounded-lg p-6 max-w-md w-full mx-4">
            <h3 className="text-lg font-semibold text-neutral-100 mb-2">
              Delete Selected Products?
            </h3>
            <p className="text-sm text-neutral-400 mb-6">
              Are you sure you want to delete {selectedProducts.size} product{selectedProducts.size !== 1 ? 's' : ''}? 
              This will remove them from your dashboard view. This action does not affect the backend database.
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={cancelDelete}
                className="px-4 py-2 text-sm bg-neutral-700 hover:bg-neutral-600 text-neutral-200 rounded-md transition"
              >
                Cancel
              </button>
              <button
                onClick={confirmDelete}
                className="px-4 py-2 text-sm bg-red-600 hover:bg-red-500 text-white rounded-md transition"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </MainLayout>
  );
}
