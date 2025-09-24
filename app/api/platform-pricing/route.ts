import {
  createAPIResponse,
  validateRequiredFields,
  APIError,
} from "@/lib/api-utils";
import { MarketplaceSearchService } from "@/lib/marketplace-search";

interface PlatformPricingRequest {
  productName: string;
  model: string;
  brand: string;
  category: string;
  condition?: string;
}

interface PlatformPrice {
  platform: string;
  price: number;
  url: string;
  verified: boolean;
  confidence: number;
  seller_rating?: number;
  availability_status: 'in_stock' | 'limited' | 'out_of_stock' | 'discontinued';
  last_checked: string;
}

interface PlatformPricingResponse {
  amazon: PlatformPrice | null;
  ebay: PlatformPrice | null;
  facebook: PlatformPrice | null;
  mercari: PlatformPrice | null;
  summary: {
    total_platforms: number;
    avg_price: number;
    price_range: { min: number; max: number };
    most_reliable_platform: string;
  };
}

export async function POST(request: Request) {
  try {
    const pricingRequest: PlatformPricingRequest = await request.json();

    console.log(
      `🔍 [PLATFORM-PRICING] Finding prices for: ${pricingRequest.productName} ${pricingRequest.model}`
    );

    // Validate required fields
    const validationError = validateRequiredFields(
      pricingRequest as unknown as Record<string, unknown>,
      ['productName', 'model', 'brand']
    );
    if (validationError) {
      throw new APIError(validationError, 400);
    }

    // Use AI to find authentic platform URLs and prices
    const platformPricing = await findPlatformPricing(pricingRequest);

    return createAPIResponse<PlatformPricingResponse>(platformPricing);
  } catch (error) {
    console.error("💥 [PLATFORM-PRICING] Error in Platform Pricing API:", error);

    if (error instanceof APIError) {
      return createAPIResponse(undefined, error.message, error.status);
    }

    return createAPIResponse(undefined, "Internal server error", 500);
  }
}

async function findPlatformPricing(request: PlatformPricingRequest): Promise<PlatformPricingResponse> {
  const searchQuery = `${request.brand} ${request.productName} ${request.model}`.trim();
  const condition = request.condition || 'used';
  
  console.log(`🔍 [PLATFORM-PRICING] Searching for: "${searchQuery}" in ${condition} condition`);

  try {
    // Use MarketplaceSearchService with existing API keys (RapidAPI, eBay, SerpAPI)
    const marketplaceService = new MarketplaceSearchService();
    const results = await marketplaceService.searchAllPlatforms(searchQuery, {
      condition,
      maxResults: 1,
      platforms: ['amazon', 'ebay']
    });

    console.log("📝 [PLATFORM-PRICING] Marketplace API results:", results);

    // Convert MarketplaceSearchService results to PlatformPricingResponse format
    const convertedResults = convertMarketplaceResults(results);
    
    // Calculate summary
    const validResults = Object.values(convertedResults).filter(result => result !== null) as PlatformPrice[];
    const summary = {
      total_platforms: validResults.length,
      avg_price: validResults.length > 0 ? validResults.reduce((sum, result) => sum + result.price, 0) / validResults.length : 0,
      price_range: validResults.length > 0 ? {
        min: Math.min(...validResults.map(r => r.price)),
        max: Math.max(...validResults.map(r => r.price))
      } : { min: 0, max: 0 },
      most_reliable_platform: findMostReliablePlatform(convertedResults)
    };

    const response: PlatformPricingResponse = {
      ...convertedResults,
      facebook: null, // Not implemented yet
      mercari: null,  // Not implemented yet
      summary
    };

    console.log("✅ [PLATFORM-PRICING] Using real marketplace API results");
    return response;

  } catch (error) {
    console.error("❌ [PLATFORM-PRICING] Marketplace search failed:", error);
    
    // Return fallback data if API fails
    const fallbackResponse: PlatformPricingResponse = {
      amazon: null,
      ebay: null,
      facebook: null,
      mercari: null,
      summary: {
        total_platforms: 0,
        avg_price: 0,
        price_range: { min: 0, max: 0 },
        most_reliable_platform: 'none'
      }
    };

    return fallbackResponse;
  }
}

/**
 * Convert MarketplaceSearchService results to PlatformPricingResponse format
 */
function convertMarketplaceResults(results: { [platform: string]: any | null }): {
  amazon: PlatformPrice | null;
  ebay: PlatformPrice | null;
} {
  console.log("🔄 [PLATFORM-PRICING] Converting marketplace results...");
  
  const convertResult = (result: any, platform: string): PlatformPrice | null => {
    if (!result) return null;
    
    return {
      platform: result.platform || platform,
      price: result.price || 0,
      url: result.url || '',
      verified: result.verified || false,
      confidence: result.confidence || 0,
      seller_rating: result.seller_rating,
      availability_status: (result.availability as 'in_stock' | 'limited' | 'out_of_stock') || 'limited',
      last_checked: result.last_updated || new Date().toISOString()
    };
  };

  return {
    amazon: convertResult(results.amazon, 'Amazon'),
    ebay: convertResult(results.ebay, 'eBay')
  };
}

/**
 * Find the most reliable platform based on confidence and seller ratings
 */
function findMostReliablePlatform(platformData: any): string {
  const platforms = Object.entries(platformData)
    .filter(([_key, value]: [string, any]) => value && value.confidence > 0)
    .sort(([, a]: [string, any], [, b]: [string, any]) => {
      // Sort by confidence * seller_rating (if available)
      const scoreA = a.confidence * (a.seller_rating || 4.0);
      const scoreB = b.confidence * (b.seller_rating || 4.0);
      return scoreB - scoreA;
    });

  return platforms.length > 0 ? platforms[0][0] : 'none';
}

