import { NextRequest } from "next/server";
import { WordPressPublishData, PublishResponse } from "@/lib/types";
import { createAPIResponse, APIError } from "@/lib/api-utils";

// Helper function to fetch image from URL and convert to base64 with metadata
async function fetchImageAsBase64(imageUrl: string): Promise<{ base64: string; mimeType: string; extension: string } | null> {
  try {
    const response = await fetch(imageUrl);
    if (!response.ok) {
      console.error(`Failed to fetch image from ${imageUrl}: ${response.statusText}`);
      return null;
    }
    
    // Get the actual MIME type from response headers and normalize to lowercase
    const contentType = response.headers.get('content-type') || '';
    const normalizedMimeType = contentType.split(';')[0].trim().toLowerCase();
    
    // Determine file extension from MIME type
    const extensionMap: Record<string, string> = {
      'image/jpeg': 'jpg',
      'image/jpg': 'jpg',
      'image/png': 'png',
      'image/webp': 'webp',
      'image/gif': 'gif',
    };
    
    // Check if we have a valid image MIME type
    if (!normalizedMimeType || !normalizedMimeType.startsWith('image/') || !extensionMap[normalizedMimeType]) {
      console.error(`❌ [IMAGE] Unsupported or missing MIME type: ${normalizedMimeType || 'none'}`);
      return null;
    }
    
    const mimeType = normalizedMimeType;
    const extension = extensionMap[mimeType];
    
    const arrayBuffer = await response.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const base64 = buffer.toString('base64');
    
    console.log(`✅ [IMAGE] Fetched and converted image to base64 (${(base64.length / 1024).toFixed(2)} KB, type: ${mimeType})`);
    return { base64, mimeType, extension };
  } catch (error) {
    console.error(`Error fetching image from ${imageUrl}:`, error);
    return null;
  }
}

// Helper function to upload image to WordPress Media Library (based on working Go implementation)
async function uploadImageToWordPress(
  base64Image: string,
  title: string,
  mimeType: string,
  extension: string,
  wpAuth: string,
  wpDomain: string
): Promise<number | null> {
  try {
    // Convert base64 to buffer
    const imageBuffer = Buffer.from(base64Image, "base64");

    // Create form data for the image upload with correct MIME type
    const formData = new FormData();
    const blob = new Blob([imageBuffer], { type: mimeType });
    const filename = `${title.replace(/\s+/g, "-").toLowerCase()}.${extension}`;

    formData.append("file", blob, filename);

    // Use the same URL format as the working Go code: ?rest_route=/wp/v2/media
    const mediaAPIURL = `${wpDomain}?rest_route=/wp/v2/media`;

    const response = await fetch(mediaAPIURL, {
      method: "POST",
      headers: {
        Authorization: `Basic ${wpAuth}`,
        // Don't set Content-Type - let the browser set it with boundary for FormData
      },
      body: formData,
    });

    // Expect 201 Created status (like Go code expects StatusCreated)
    if (response.status !== 201) {
      const errorText = await response.text();
      console.error(
        `WordPress media upload error (${response.status}):`,
        errorText
      );
      return null;
    }

    const mediaData = await response.json();
    console.log(
      `✅ [MEDIA] Uploaded image with ID: ${mediaData.id}, URL: ${mediaData.source_url}`
    );
    return mediaData.id;
  } catch (error) {
    console.error("Image upload failed:", error);
    return null;
  }
}

// WooCommerce API Product Interface (based on official docs)
interface WooCommerceProduct {
  name: string;
  type: "simple";
  status: "draft" | "pending" | "private" | "publish";
  sale_price?: string;
  description: string;
  short_description: string;
  sku?: string;
  manage_stock: boolean;
  stock_quantity?: number;
  stock_status: "instock" | "outofstock" | "onbackorder";
  catalog_visibility: "visible" | "catalog" | "search" | "hidden";
  featured: boolean;
  shipping_class?: string;
  categories: { id?: number; name: string }[];
  tags: { id?: number; name: string }[];
  images: { id?: number; src?: string; name?: string; alt?: string }[];
  meta_data: { key: string; value: string | number }[];
  slug?: string;
}

async function publishToWordPress(
  data: WordPressPublishData
): Promise<PublishResponse> {
  const {
    WOOCOMMERCE_CONSUMER_KEY,
    WOOCOMMERCE_CONSUMER_SECRET,
    WOOCOMMERCE_STORE_URL,
  } = process.env;

  if (!WOOCOMMERCE_CONSUMER_KEY || !WOOCOMMERCE_CONSUMER_SECRET || !WOOCOMMERCE_STORE_URL) {
    throw new APIError(
      "WooCommerce credentials not configured. Please check your environment variables.",
      500
    );
  }

  // Validate store URL format
  if (!WOOCOMMERCE_STORE_URL.startsWith("http")) {
    throw new APIError(
      "WOOCOMMERCE_STORE_URL must include the protocol (http:// or https://)",
      500
    );
  }

  try {
    // Create WooCommerce REST API authentication
    const wcAuth = Buffer.from(
      `${WOOCOMMERCE_CONSUMER_KEY}:${WOOCOMMERCE_CONSUMER_SECRET}`
    ).toString("base64");

    // Upload images to WordPress Media Library
    console.log(`🖼️ [PUBLISH] Uploading ${data.images.length} images to WordPress Media Library...`);
    
    const productImages: { id?: number; src?: string }[] = [];
    
    for (let i = 0; i < data.images.length; i++) {
      const imageUrl = data.images[i];
      console.log(`📤 [IMAGE ${i + 1}/${data.images.length}] Fetching from Supabase: ${imageUrl}`);
      
      // Fetch image and convert to base64 with metadata
      const imageData = await fetchImageAsBase64(imageUrl);
      
      if (imageData) {
        // Upload to WordPress Media Library with correct MIME type
        const mediaId = await uploadImageToWordPress(
          imageData.base64,
          `${data.title} - Image ${i + 1}`,
          imageData.mimeType,
          imageData.extension,
          wcAuth,
          WOOCOMMERCE_STORE_URL
        );
        
        if (mediaId) {
          productImages.push({ id: mediaId });
          console.log(`✅ [IMAGE ${i + 1}/${data.images.length}] Uploaded to WordPress Media Library (ID: ${mediaId})`);
        } else {
          // Fallback to direct URL for this specific image
          console.warn(`⚠️ [IMAGE ${i + 1}/${data.images.length}] Upload failed, using direct URL fallback`);
          productImages.push({ src: imageUrl });
        }
      } else {
        // Fallback to direct URL if fetch failed
        console.warn(`⚠️ [IMAGE ${i + 1}/${data.images.length}] Fetch failed, using direct URL fallback`);
        productImages.push({ src: imageUrl });
      }
    }

    const uploadedCount = productImages.filter(img => img.id).length;
    console.log(`🖼️ [PUBLISH] Successfully uploaded ${uploadedCount}/${data.images.length} images to WordPress Media Library`);

    // Generate unique slug and SKU to prevent duplicates
    const timestamp = Date.now();
    const slug = data.title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "");

    const uniqueSku = data.sku ? `${data.sku}-${timestamp}` : `product-${timestamp}`;

    // Prepare WooCommerce product data - ALWAYS CREATE AS DRAFT
    const productData: WooCommerceProduct = {
      name: data.title,
      slug: slug,
      type: "simple",
      status: "draft", // ALWAYS DRAFT as requested
      featured: false,
      catalog_visibility: "visible",
      description: data.description,
      short_description:
        data.description.length > 200
          ? data.description.substring(0, 200) + "..."
          : data.description,
      sku: uniqueSku,
      sale_price: data.price > 0 ? data.price.toString() : undefined,
      manage_stock: true,
      stock_quantity: data.stockQuantity || 1,
      stock_status: "instock",
      shipping_class: data.shippingClass || "",
      categories: (data.categories || []).map((cat) => ({ name: cat })),
      tags: (data.tags || []).map((tag) => ({ name: tag })),
      images: productImages,
      meta_data: [
        { key: "_condition", value: data.condition || "New" },
        { key: "_brand", value: data.brand || "" },
        { key: "_flip_forge_processed", value: "true" },
        { key: "_processing_date", value: new Date().toISOString() },
        ...(data.conditionDetails ? [{ key: "_condition_details", value: data.conditionDetails }] : []),
        ...(data.specifications && typeof data.specifications === 'object' 
          ? Object.entries(data.specifications).map(([key, value]) => ({
              key: `_spec_${key.toLowerCase().replace(/\s+/g, "_")}`,
              value: value,
            }))
          : []
        ),
      ],
    };

    console.log(`🚀 [PUBLISH] Creating DRAFT product in WooCommerce...`);

    const response = await fetch(`${WOOCOMMERCE_STORE_URL}/wp-json/wc/v3/products`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${wcAuth}`,
      },
      body: JSON.stringify(productData),
    });

    if (!response.ok) {
      const errorData = await response.text();
      console.error("WooCommerce API Error:", errorData);
      throw new APIError(
        `Failed to publish to WooCommerce: ${response.statusText}`,
        response.status
      );
    }

    const result = await response.json();

    console.log(`✅ [PUBLISH] DRAFT product created successfully:`, {
      id: result.id,
      name: result.name,
      status: result.status,
      permalink: result.permalink,
      images: result.images?.length || 0,
    });

    return {
      success: true,
      productId: result.id.toString(),
      productUrl: result.permalink,
      platform: "wordpress",
    };
  } catch (error) {
    console.error("WooCommerce publishing error:", error);
    throw error instanceof APIError
      ? error
      : new APIError("Failed to publish to WooCommerce", 500);
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { platform, data } = body;

    console.log(`🚀 [PUBLISH] Publishing to platform: ${platform}`);

    if (platform === "wordpress") {
      const result = await publishToWordPress(data as WordPressPublishData);
      return createAPIResponse<PublishResponse>(result);
    } else {
      // For other platforms, return "not implemented" message
      return createAPIResponse<PublishResponse>({
        success: false,
        error: "Work in progress - not implemented yet",
        platform: platform,
      });
    }
  } catch (error) {
    console.error("💥 [PUBLISH] Error in publish API:", error);

    if (error instanceof APIError) {
      return createAPIResponse(undefined, error.message, error.status);
    }

    return createAPIResponse(undefined, "Internal server error", 500);
  }
}
