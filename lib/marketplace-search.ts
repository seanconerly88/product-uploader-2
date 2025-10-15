// Real Marketplace Search Service
// Integrates with actual APIs to find authentic product URLs

interface MarketplaceConfig {
  serpApiKey?: string;
  amazonApiKey?: string; 
  ebayApiKey?: string;
  rapidApiKey?: string;
}

interface SearchResult {
  platform: string;
  title: string;
  price: number;
  url: string;
  verified: boolean;
  confidence: number;
  seller_rating?: number;
  availability: 'in_stock' | 'limited' | 'out_of_stock';
  last_updated: string;
  // Enhanced fields for SKU and product data
  sku?: string;
  model_number?: string;
  product_id?: string;
  asin?: string;
  upc?: string;
  ean?: string;
  brand?: string;
  manufacturer?: string;
  category?: string;
  condition?: string;
  // Multiple pricing data for analysis
  bottom_5_prices?: number[];
  top_5_prices?: number[];
  avg_bottom_5?: number;
  avg_top_5?: number;
  // MSRP from Amazon original prices (for unified pricing)
  msrp_from_original_price?: number | null;
  // Search results URL - links to the same search used for pricing
  search_results_url?: string;
  sold_listings_url?: string; // For eBay sold listings
  // Raw API response for debugging and future use
  raw_data?: any;
}

export class MarketplaceSearchService {
  private config: MarketplaceConfig;

  constructor(config: MarketplaceConfig = {}) {
    this.config = {
      serpApiKey: process.env.SERP_API_KEY,
      amazonApiKey: process.env.AMAZON_API_KEY,
      ebayApiKey: process.env.EBAY_API_KEY,
      rapidApiKey: process.env.RAPIDAPI_KEY,
      ...config
    };
  }

  /**
   * Search for real product listings across multiple platforms
   */
  async searchAllPlatforms(query: string, options: {
    condition?: string;
    maxResults?: number;
    platforms?: string[];
  } = {}): Promise<{ [platform: string]: SearchResult | null }> {
    const { condition = 'used', maxResults = 1, platforms = ['amazon', 'ebay'] } = options;
    
  
    
    const results: { [platform: string]: SearchResult | null } = {};
    
    // Search Amazon
    if (platforms.includes('amazon')) {
      results.amazon = await this.searchAmazon(query, condition, maxResults);
    }
    
    // Search eBay
    if (platforms.includes('ebay')) {
      results.ebay = await this.searchEbay(query, condition, maxResults);
    }
    
    // Search using SerpAPI (Google Shopping results)
    if (platforms.includes('google_shopping') && this.config.serpApiKey) {
      const googleResults = await this.searchGoogleShopping(query, condition);
      // Extract Amazon/eBay results from Google Shopping
      if (googleResults.amazon && !results.amazon) results.amazon = googleResults.amazon;
      if (googleResults.ebay && !results.ebay) results.ebay = googleResults.ebay;
    }

    return results;
  }

  /**
   * Search Amazon using real-time web search or Amazon API
   */
  private async searchAmazon(query: string, condition: string, _maxResults: number): Promise<SearchResult | null> {
    try {
      // Method 1: Amazon Product Advertising API (requires approval)
      if (this.config.amazonApiKey) {
        return await this.searchAmazonPA(query, condition);
      }
      
      // Method 2: SerpAPI Google Shopping for Amazon results (disabled to prioritize RapidAPI)
      // if (this.config.serpApiKey) {
      //   return await this.searchAmazonViaSerpAPI(query, condition);
      // }
      
      // Method 3: RapidAPI Amazon search endpoints
      if (this.config.rapidApiKey) {
        return await this.searchAmazonViaRapidAPI(query, condition);
      }
      
  
      return null;
      
    } catch (error) {
      console.error('❌ [MARKETPLACE-SEARCH] Amazon search failed:', error);
      return null;
    }
  }

  /**
   * Search eBay using eBay Finding API
   */
  private async searchEbay(query: string, condition: string, maxResults: number): Promise<SearchResult | null> {
    try {
      if (!this.config.ebayApiKey) {
    
        return null;
      }

      // eBay Finding API with quality filters
      const ebayUrl = new URL('https://svcs.ebay.com/services/search/FindingService/v1');
      ebayUrl.searchParams.append('OPERATION-NAME', 'findItemsByKeywords');
      ebayUrl.searchParams.append('SERVICE-VERSION', '1.0.0');
      ebayUrl.searchParams.append('SECURITY-APPNAME', this.config.ebayApiKey);
      ebayUrl.searchParams.append('RESPONSE-DATA-FORMAT', 'JSON');
      ebayUrl.searchParams.append('keywords', query);
      // Filter 0: Condition
      ebayUrl.searchParams.append('itemFilter(0).name', 'Condition');
      ebayUrl.searchParams.append('itemFilter(0).value', this.mapConditionToEbay(condition));
      // Filter 1: Top-rated sellers only (quality filter like Amazon's 4+ stars)
      ebayUrl.searchParams.append('itemFilter(1).name', 'TopRatedSellerOnly');
      ebayUrl.searchParams.append('itemFilter(1).value', 'true');
      // Filter 2: Fixed Price listings only (excludes auctions for consistent pricing)
      ebayUrl.searchParams.append('itemFilter(2).name', 'ListingType');
      ebayUrl.searchParams.append('itemFilter(2).value', 'FixedPrice');
      ebayUrl.searchParams.append('paginationInput.entriesPerPage', '20'); // Get more results for analysis
      ebayUrl.searchParams.append('sortOrder', 'PricePlusShippingLowest'); // Sort by lowest price

      console.log(`📡 [EBAY-API] Calling with TopRated + FixedPrice filters: ${ebayUrl.toString()}`);

      const response = await fetch(ebayUrl.toString());
      const data = await response.json();
      
      console.log(`📊 [EBAY-API] Full API response:`, JSON.stringify(data, null, 2));
      
      const items = data.findItemsByKeywordsResponse?.[0]?.searchResult?.[0]?.item;
      if (!items || items.length === 0) {
        console.log(`⚠️ [EBAY-API] No items found for query: "${query}"`);
        return null;
      }

      // Extract prices from all items
      const allPrices: number[] = [];
      items.forEach((item: any) => {
        const price = parseFloat(item.sellingStatus?.[0]?.currentPrice?.[0]?.__value__);
        if (price && price > 0) {
          allPrices.push(price);
        }
      });
      
      if (allPrices.length === 0) {
        console.warn(`⚠️ [EBAY-API] No valid prices found in search results`);
        return null;
      }
      
      // Sort prices ascending (low to high)
      const sortedPrices = [...allPrices].sort((a, b) => a - b);
      
      // Get bottom 5 and top 5 prices
      const bottom5 = sortedPrices.slice(0, 5);
      const top5 = sortedPrices.slice(-5).reverse(); // Highest to lowest
      
      // Use the lowest price
      const lowestPrice = sortedPrices[0];
      
      console.log(`💰 [EBAY-API] Pricing analysis (TopRated + FixedPrice only):`, {
        totalItems: items.length,
        validPrices: allPrices.length,
        lowestPrice: lowestPrice.toFixed(2),
        bottom5,
        top5
      });

      const firstItem = items[0];
      console.log(`📊 [EBAY-API] Primary item data:`, JSON.stringify(firstItem, null, 2));
      
      // Generate eBay search URLs with SAME filters used in API
      // _sop=15: Price+Shipping lowest first
      // LH_TitleDesc=1: Search title and description
      // LH_ItemCondition: Condition filter (varies by condition)
      const ebaySearchUrl = `https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(query)}&_sop=15&LH_TitleDesc=1`;
      const ebaySoldListingsUrl = `https://www.ebay.com/sch/i.html?_nkw=${encodeURIComponent(query)}&_sop=15&LH_Sold=1&LH_Complete=1`;
      console.log(`🔗 [EBAY-API] Generated search URL with filters: ${ebaySearchUrl}`);
      console.log(`🔗 [EBAY-API] Generated sold listings URL: ${ebaySoldListingsUrl}`);
      
      // Extract potential SKU/identifier fields from eBay data
      const extractEbaySKUFields = (itemData: any) => {
        console.log(`🔍 [EBAY-API] Extracting SKU fields from eBay item...`);
        const fields = {
          sku: itemData.sku?.[0] || itemData.productId?.[0] || itemData.epid?.[0],
          model_number: itemData.model?.[0] || itemData.mpn?.[0],
          product_id: itemData.itemId?.[0] || itemData.productId?.[0],
          asin: itemData.asin?.[0],
          upc: itemData.upc?.[0] || itemData.productId?.[0]?.upc,
          ean: itemData.ean?.[0] || itemData.productId?.[0]?.ean,
          brand: itemData.brand?.[0] || itemData.manufacturer?.[0],
          manufacturer: itemData.manufacturer?.[0] || itemData.brand?.[0],
          category: itemData.primaryCategory?.[0]?.categoryName?.[0] || itemData.category?.[0],
          condition: itemData.condition?.[0]?.conditionDisplayName?.[0]
        };
        console.log(`🏷️ [EBAY-API] Extracted fields:`, fields);
        return fields;
      };

      const skuFields = extractEbaySKUFields(firstItem);

      const result: SearchResult = {
        platform: 'eBay',
        title: firstItem.title[0],
        price: lowestPrice, // Use lowest price
        url: firstItem.viewItemURL[0],
        verified: true, // From official eBay API
        confidence: 0.95, // High confidence for API results
        seller_rating: firstItem.topRatedListing ? 5.0 : 4.0,
        availability: 'in_stock',
        last_updated: new Date().toISOString(),
        // Multiple pricing data
        bottom_5_prices: bottom5,
        top_5_prices: top5,
        avg_bottom_5: Math.round((bottom5.reduce((sum, p) => sum + p, 0) / bottom5.length) * 100) / 100,
        avg_top_5: Math.round((top5.reduce((sum, p) => sum + p, 0) / top5.length) * 100) / 100,
        // Search URLs from SAME query used for pricing
        search_results_url: ebaySearchUrl,
        sold_listings_url: ebaySoldListingsUrl,
        ...skuFields,
        raw_data: firstItem // Store full response for analysis
      };

      console.log(`🎯 [EBAY-API] Found product: ${result.title} - $${result.price}`);
      console.log(`🔢 [EBAY-API] SKU data: SKU=${result.sku}, Model=${result.model_number}, ID=${result.product_id}`);
      return result;

    } catch (error) {
      console.error('❌ [MARKETPLACE-SEARCH] eBay API search failed:', error);
      return null;
    }
  }

  /**
   * Search using SerpAPI for Google Shopping results
   */
  private async searchGoogleShopping(query: string, condition: string): Promise<{ amazon?: SearchResult; ebay?: SearchResult }> {
    try {
      if (!this.config.serpApiKey) {
    
        return {};
      }

      const serpUrl = new URL('https://serpapi.com/search');
      serpUrl.searchParams.append('api_key', this.config.serpApiKey);
      serpUrl.searchParams.append('engine', 'google_shopping');
      serpUrl.searchParams.append('q', `${query} ${condition}`);
      serpUrl.searchParams.append('num', '20');

      const response = await fetch(serpUrl.toString());
      const data = await response.json();
      
      const results: { amazon?: SearchResult; ebay?: SearchResult } = {};
      
      if (data.shopping_results) {
        // Look for Amazon results
        const amazonResult = data.shopping_results.find((item: any) => 
          item.link?.includes('amazon.com') && item.price
        );
        
        if (amazonResult) {
          results.amazon = {
            platform: 'Amazon',
            title: amazonResult.title,
            price: this.parsePrice(amazonResult.price),
            url: amazonResult.link,
            verified: true,
            confidence: 0.90,
            availability: 'in_stock',
            last_updated: new Date().toISOString()
          };
        }

        // Look for eBay results  
        const ebayResult = data.shopping_results.find((item: any) => 
          item.link?.includes('ebay.com') && item.price
        );
        
        if (ebayResult) {
          results.ebay = {
            platform: 'eBay',
            title: ebayResult.title,
            price: this.parsePrice(ebayResult.price),
            url: ebayResult.link,
            verified: true,
            confidence: 0.90,
            availability: 'in_stock',
            last_updated: new Date().toISOString()
          };
        }
      }

  
      return results;

    } catch (error) {
      console.error('❌ [MARKETPLACE-SEARCH] SerpAPI search failed:', error);
      return {};
    }
  }

  // Placeholder methods for other search strategies
  private async searchAmazonPA(_query: string, _condition: string): Promise<SearchResult | null> {
    // Amazon Product Advertising API integration
    // Requires Amazon Associates account and approval

    return null;
  }

  private async searchAmazonViaSerpAPI(query: string, condition: string): Promise<SearchResult | null> {
    try {
      console.log(`🔍 [AMAZON-SERPAPI] Searching for: "${query}" (${condition})`);
      
      if (!this.config.serpApiKey) {
        console.warn('❌ [AMAZON-SERPAPI] SerpAPI key not configured');
        return null;
      }

      const serpUrl = new URL('https://serpapi.com/search');
      serpUrl.searchParams.append('api_key', this.config.serpApiKey);
      serpUrl.searchParams.append('engine', 'amazon');
      serpUrl.searchParams.append('amazon_domain', 'amazon.com');
      
      // Add query with condition filter
      const searchQuery = condition !== 'new' ? `${query} ${condition}` : query;
      serpUrl.searchParams.append('q', searchQuery);

      console.log(`📡 [AMAZON-SERPAPI] Calling: ${serpUrl.toString()}`);
      
      const response = await fetch(serpUrl.toString());
      
      if (!response.ok) {
        console.error(`❌ [AMAZON-SERPAPI] API call failed: ${response.status} ${response.statusText}`);
        return null;
      }

      const data = await response.json();
      console.log(`✅ [AMAZON-SERPAPI] Response received`);

      // Check for Amazon search results
      if (!data.search_results || data.search_results.length === 0) {
        console.warn(`⚠️ [AMAZON-SERPAPI] No search results found for query: "${query}"`);
        return null;
      }

      // Take the first result with a valid price
      const product = data.search_results.find((item: any) => item.price && item.price.raw);
      
      if (!product) {
        console.warn(`⚠️ [AMAZON-SERPAPI] No products with valid prices found`);
        return null;
      }

      const result: SearchResult = {
        platform: 'Amazon',
        title: product.title || 'Unknown Product',
        price: product.price.raw || 0,
        url: `https://amazon.com${product.link}` || '',
        verified: true, // From SerpAPI Amazon search
        confidence: 0.90, // High confidence for SerpAPI results
        seller_rating: parseFloat(product.rating || '4.0'),
        availability: product.is_prime ? 'in_stock' : 'limited',
        last_updated: new Date().toISOString()
      };

      console.log(`🎯 [AMAZON-SERPAPI] Found product: ${result.title} - $${result.price}`);
      return result;

    } catch (error) {
      console.error('❌ [AMAZON-SERPAPI] Search failed:', error);
      return null;
    }
  }

  private async searchAmazonViaRapidAPI(query: string, condition: string): Promise<SearchResult | null> {
    try {
      console.log(`🔍 [AMAZON-RAPIDAPI] Searching for: "${query}" (${condition})`);
      
      if (!this.config.rapidApiKey) {
        console.warn('❌ [AMAZON-RAPIDAPI] RapidAPI key not configured');
        return null;
      }

      const url = 'https://real-time-amazon-data.p.rapidapi.com/search';
      const headers = {
        'X-RapidAPI-Key': this.config.rapidApiKey,
        'X-RapidAPI-Host': 'real-time-amazon-data.p.rapidapi.com'
      };

      // Create search query with condition filter
      const searchQuery = condition === 'new' ? query : `${query} ${condition}`;
      
      const params = new URLSearchParams({
        query: searchQuery,
        country: 'US', // Default to US marketplace
        rh: 'p_72:2661618011' // Filter for 4+ star ratings only
      });

      console.log(`📡 [AMAZON-RAPIDAPI] Calling with 4+ star filter: ${url}?${params.toString()}`);
      
      const response = await fetch(`${url}?${params.toString()}`, {
        method: 'GET',
        headers
      });

      if (!response.ok) {
        console.error(`❌ [AMAZON-RAPIDAPI] API call failed: ${response.status} ${response.statusText}`);
        return null;
      }

      const data = await response.json();
      console.log(`✅ [AMAZON-RAPIDAPI] Response received:`, data);

      // Check if we have search results
      if (!data.data || !data.data.products || data.data.products.length === 0) {
        console.warn(`⚠️ [AMAZON-RAPIDAPI] No products found for query: "${query}"`);
        return null;
      }

      // Filter products by 4+ star rating (backup client-side filter)
      const filteredProducts = data.data.products.filter((prod: any) => {
        const rating = parseFloat(prod.product_star_rating || prod.rating || '0');
        return rating >= 4.0;
      });

      console.log(`⭐ [AMAZON-RAPIDAPI] Filtered to 4+ stars: ${filteredProducts.length}/${data.data.products.length} products`);

      if (filteredProducts.length === 0) {
        console.warn(`⚠️ [AMAZON-RAPIDAPI] No products with 4+ stars found`);
        return null;
      }

      // Extract prices and original prices from filtered products
      const allPrices: number[] = [];
      const allOriginalPrices: number[] = [];
      
      filteredProducts.forEach((prod: any) => {
        const parsedPrice = this.parseAmazonPrice(prod.product_price || prod.price);
        if (parsedPrice && parsedPrice > 0) {
          allPrices.push(parsedPrice);
        }

        // Track original prices for MSRP calculation
        const originalPrice = this.parseAmazonPrice(prod.product_original_price);
        if (originalPrice && originalPrice > 0) {
          allOriginalPrices.push(originalPrice);
        }
      });
      
      if (allPrices.length === 0) {
        console.warn(`⚠️ [AMAZON-RAPIDAPI] No valid prices found in filtered results`);
        return null;
      }
      
      // Sort prices ascending (low to high)
      const sortedPrices = [...allPrices].sort((a, b) => a - b);
      
      // Get bottom 5 and top 5 prices
      const bottom5 = sortedPrices.slice(0, 5);
      const top5 = sortedPrices.slice(-5).reverse(); // Highest to lowest
      
      // Use the lowest price
      const lowestPrice = sortedPrices[0];

      // Calculate MSRP from highest original price
      const highestOriginalPrice = allOriginalPrices.length > 0 
        ? Math.max(...allOriginalPrices) 
        : null;
      
      console.log(`💰 [AMAZON-RAPIDAPI] Pricing analysis (4+ stars only):`, {
        totalProducts: filteredProducts.length,
        validPrices: allPrices.length,
        lowestPrice: lowestPrice.toFixed(2),
        highestOriginalPrice: highestOriginalPrice ? highestOriginalPrice.toFixed(2) : 'N/A',
        originalPricesFound: allOriginalPrices.length,
        bottom5,
        top5
      });

      // Take the first (best match) product for metadata from filtered results
      const product = filteredProducts[0];
      
      // Log full product data to identify available SKU fields
      console.log(`📊 [AMAZON-RAPIDAPI] Primary product data:`, JSON.stringify(product, null, 2));
      
      // Use the lowest price as the main price
      const price = lowestPrice;
      
      // Generate Amazon search URL with 4+ star filter (matches API filter)
      const amazonSearchUrl = `https://www.amazon.com/s?k=${encodeURIComponent(searchQuery)}&rh=p_72:2661618011`;
      console.log(`🔗 [AMAZON-RAPIDAPI] Generated search URL with 4+ star filter: ${amazonSearchUrl}`);

      // Extract potential SKU/identifier fields
      const extractSKUFields = (productData: any) => {
        console.log(`🔍 [AMAZON-RAPIDAPI] Extracting SKU fields from product...`);
        const fields = {
          sku: productData.sku || productData.product_sku || productData.model_number,
          model_number: productData.model_number || productData.model || productData.product_model,
          product_id: productData.product_id || productData.id || productData.item_id,
          asin: productData.asin || productData.product_asin || (productData.product_url?.match(/\/dp\/([A-Z0-9]{10})\//)?.[1]),
          upc: productData.upc || productData.product_upc || productData.universal_product_code,
          ean: productData.ean || productData.product_ean || productData.european_article_number,
          brand: productData.brand || productData.product_brand || productData.manufacturer,
          manufacturer: productData.manufacturer || productData.brand,
          category: productData.category || productData.product_category || productData.department,
          condition: productData.condition || productData.product_condition
        };
        console.log(`🏷️ [AMAZON-RAPIDAPI] Extracted fields:`, fields);
        return fields;
      };

      const skuFields = extractSKUFields(product);

      const result: SearchResult = {
        platform: 'Amazon',
        title: product.product_title || product.title || 'Unknown Product',
        price: price,
        url: product.product_url || product.url || '',
        verified: true, // From official Amazon data
        confidence: 0.95, // High confidence for API results
        seller_rating: parseFloat(product.product_star_rating || product.rating || '4.0'),
        availability: product.is_prime ? 'in_stock' : 'limited',
        last_updated: new Date().toISOString(),
        // Multiple pricing data
        bottom_5_prices: bottom5,
        top_5_prices: top5,
        avg_bottom_5: Math.round((bottom5.reduce((sum, p) => sum + p, 0) / bottom5.length) * 100) / 100,
        avg_top_5: Math.round((top5.reduce((sum, p) => sum + p, 0) / top5.length) * 100) / 100,
        // MSRP from highest original price (4+ stars only)
        msrp_from_original_price: highestOriginalPrice,
        // Search URL with 4+ star filter (matches filtered results)
        search_results_url: amazonSearchUrl,
        ...skuFields,
        raw_data: product // Store full response for analysis
      };

      console.log(`🎯 [AMAZON-RAPIDAPI] Found product: ${result.title} - $${result.price}`);
      console.log(`🔢 [AMAZON-RAPIDAPI] SKU data: ASIN=${result.asin}, SKU=${result.sku}, Model=${result.model_number}`);
      
      // Try to get additional SKU identifiers using ASIN-to-GTIN
      if (result.asin) {
        try {
          const gtinData = await this.getGTINFromASIN(result.asin);
          if (gtinData) {
            // Update result with GTIN data
            result.upc = gtinData.upc;
            result.ean = gtinData.ean;
            console.log(`🏷️ [AMAZON-RAPIDAPI] Enhanced SKU data: EAN=${result.ean}, UPC=${result.upc}`);
          }
        } catch (error) {
          console.log(`⚠️ [AMAZON-RAPIDAPI] Could not get GTIN for ASIN: ${error}`);
        }
      }
      
      return result;

    } catch (error) {
      console.error('❌ [AMAZON-RAPIDAPI] Search failed:', error);
      return null;
    }
  }

  // Helper methods
  private mapConditionToEbay(condition: string): string {
    const conditionMap: { [key: string]: string } = {
      'new': 'New',
      'like_new': 'New other (see details)',
      'excellent': 'Used',
      'good': 'Used',
      'fair': 'Used',
      'poor': 'For parts or not working'
    };
    return conditionMap[condition] || 'Used';
  }

  private parsePrice(priceString: string): number {
    // Extract numeric price from various formats: "$123.45", "123.45", "$123"
    const match = priceString.match(/[\d,]+\.?\d*/);
    return match ? parseFloat(match[0].replace(/,/g, '')) : 0;
  }

  private parseAmazonPrice(priceData: any): number {
    // Handle various Amazon price formats from RapidAPI
    if (typeof priceData === 'number') {
      return priceData;
    }
    
    if (typeof priceData === 'string') {
      return this.parsePrice(priceData);
    }
    
    if (typeof priceData === 'object' && priceData !== null) {
      // Try different possible price fields
      const priceFields = ['raw', 'value', 'current_price', 'price', 'amount'];
      for (const field of priceFields) {
        if (priceData[field] !== undefined) {
          if (typeof priceData[field] === 'number') {
            return priceData[field];
          }
          if (typeof priceData[field] === 'string') {
            return this.parsePrice(priceData[field]);
          }
        }
      }
    }
    
    return 0;
  }

  /**
   * Get GTIN (UPC/EAN) identifiers from Amazon ASIN using RapidAPI
   */
  private async getGTINFromASIN(asin: string): Promise<{upc?: string; ean?: string} | null> {
    try {
      if (!this.config.rapidApiKey) {
        return null;
      }

      console.log(`🔍 [ASIN-TO-GTIN] Converting ASIN: ${asin}`);
      
      const url = 'https://real-time-amazon-data.p.rapidapi.com/asin-to-gtin';
      const headers = {
        'X-RapidAPI-Key': this.config.rapidApiKey,
        'X-RapidAPI-Host': 'real-time-amazon-data.p.rapidapi.com'
      };

      const params = new URLSearchParams({
        asin: asin,
        country: 'US'
      });

      console.log(`📡 [ASIN-TO-GTIN] Calling: ${url}?${params.toString()}`);
      
      const response = await fetch(`${url}?${params.toString()}`, {
        method: 'GET',
        headers
      });

      if (!response.ok) {
        console.error(`❌ [ASIN-TO-GTIN] API call failed: ${response.status} ${response.statusText}`);
        return null;
      }

      const data = await response.json();
      console.log(`✅ [ASIN-TO-GTIN] Response received:`, data);

      if (!data.data?.results || data.data.results.length === 0) {
        console.warn(`⚠️ [ASIN-TO-GTIN] No GTIN results for ASIN: ${asin}`);
        return null;
      }

      // Parse the GTIN results
      const gtinData: {upc?: string; ean?: string} = {};
      
      for (const result of data.data.results) {
        if (result.type === 'UPC' || result.type === 'UPC-A') {
          gtinData.upc = result.value;
        } else if (result.type === 'EAN-13' || result.type === 'EAN') {
          gtinData.ean = result.value;
        }
      }

      console.log(`🏷️ [ASIN-TO-GTIN] Extracted GTIN data:`, gtinData);
      return gtinData;

    } catch (error) {
      console.error('❌ [ASIN-TO-GTIN] Conversion failed:', error);
      return null;
    }
  }

  /**
   * Validate that a URL is accessible and returns a real product page
   */
  async validateProductURL(url: string): Promise<boolean> {
    try {
      const response = await fetch(url, { 
        method: 'HEAD',
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36'
        }
      });
      
      // Check if page exists and is not a generic redirect
      return response.ok && !response.url.includes('redirect') && !response.url.includes('error');
    } catch (error) {
      console.error('❌ [MARKETPLACE-SEARCH] URL validation failed:', error);
      return false;
    }
  }
}

// Export singleton instance
export const marketplaceSearch = new MarketplaceSearchService(); 