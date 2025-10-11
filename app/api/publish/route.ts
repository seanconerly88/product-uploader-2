import { NextRequest } from "next/server";
import { WordPressPublishData, PublishResponse } from "@/lib/types";
import { createAPIResponse, APIError } from "@/lib/api-utils";

// Helper function to upload image to WordPress Media Library (based on working Go implementation)
async function uploadImageToWordPress(
  base64Image: string,
  title: string,
  wpAuth: string,
  wpDomain: string
): Promise<number | null> {
  try {
    // Convert base64 to buffer
    const imageBuffer = Buffer.from(base64Image, "base64");

    // Create form data for the image upload (matching Go multipart approach)
    const formData = new FormData();
    const blob = new Blob([imageBuffer], { type: "image/jpeg" });
    const filename = `${title.replace(/\s+/g, "-").toLowerCase()}.jpg`;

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
  regular_price: string;
  description: string;
  short_description: string;
  sku?: string;
  manage_stock: boolean;
  stock_quantity?: number;
  stock_status: "instock" | "outofstock" | "onbackorder";
  catalog_visibility: "visible" | "catalog" | "search" | "hidden";
  featured: boolean;
  categories: { id?: number; name: string }[];
  tags: { id?: number; name: string }[];
  images: { id?: number; src?: string; name?: string; alt?: string }[];
  meta_data: { key: string; value: string | number }[];
  slug?: string;
  weight?: string;
  dimensions?: {
    length: string;
    width: string;
    height: string;
  };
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

    // Convert image URLs to WooCommerce format (use direct URLs from Supabase storage)
    const imageUrls = data.images.map((imgUrl, index) => ({
      src: imgUrl,
      name: `${data.title} - Image ${index + 1}`,
      alt: data.title
    }));

    console.log(
      `🖼️ [PUBLISH] Preparing ${imageUrls.length} images for WooCommerce...`
    );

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
      regular_price: data.price.toString(),
      manage_stock: true,
      stock_quantity: data.stockQuantity || 1,
      stock_status: "instock",
      categories: (data.categories || []).map((cat) => ({ name: cat })),
      tags: (data.tags || []).map((tag) => ({ name: tag })),
      images: imageUrls,
      meta_data: [
        { key: "_condition", value: data.condition || "New" },
        { key: "_brand", value: data.brand || "" },
        { key: "_flip_forge_processed", value: "true" },
        { key: "_processing_date", value: new Date().toISOString() },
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
