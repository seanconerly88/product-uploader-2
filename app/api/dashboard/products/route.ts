// app/api/dashboard/products/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { createClient } from '@/lib/supabase/server'
import { getAdminClient } from '@/lib/supabase/admin'

export const runtime = 'nodejs'

export async function GET(request: NextRequest) {
  try {
    const supabase = await createClient()
    
    // Use demo user directly (no authentication required)
    const userId = '66c9ebb5-0eed-429a-acde-a0ecb85a8eb1'  // Demo user
    console.log('🔧 [PRODUCTS] Using demo user:', userId)

    // Get query parameters
    const url = new URL(request.url)
    const status = url.searchParams.get('status')
    const search = url.searchParams.get('search')
    const page = parseInt(url.searchParams.get('page') || '1')
    const limit = parseInt(url.searchParams.get('limit') || '25')
    const offset = (page - 1) * limit

    console.log('🔍 [PRODUCTS] Query params:', { status, search, page, limit })

    // Build query - get ALL products for multi-user access (sorted by newest first)
    let query = supabase
      .from('products')
      .select(`
        *,
        product_images(
          id,
          image_url,
          is_primary,
          file_name
        )
      `)
      .order('created_at', { ascending: false })

    // Apply filters
    if (status && status !== 'all') {
      query = query.eq('status', status)
    }

    if (search) {
      query = query.or(`name.ilike.%${search}%,model.ilike.%${search}%`)
    }

    // Get total count for pagination (all products)
    const countQuery = supabase
      .from('products')
      .select('id', { count: 'exact', head: true })

    if (status && status !== 'all') {
      countQuery.eq('status', status)
    }
    if (search) {
      countQuery.or(`name.ilike.%${search}%,model.ilike.%${search}%`)
    }

    // First get products and count
    const [{ data: products, error: productsError }, { count, error: countError }] = await Promise.all([
      query.range(offset, offset + limit - 1),
      countQuery
    ])

    if (productsError) {
      throw new Error(`Failed to fetch products: ${productsError.message}`)
    }

    if (countError) {
      throw new Error(`Failed to fetch count: ${countError.message}`)
    }

    // Get all product IDs for bulk enrichment data fetch
    const productIds = (products || []).map(p => p.id)
    console.log(`🔍 [PRODUCTS] Fetching enrichment data for ${productIds.length} products`)

    // Bulk fetch enrichment data from related tables using admin client for proper permissions
    const adminClient = getAdminClient()
    const [
      { data: marketData },
      { data: analysisData },
      { data: seoData }
    ] = await Promise.all([
      adminClient.from('market_research_data').select('*').in('product_id', productIds),
      adminClient.from('product_analysis_data').select('*').in('product_id', productIds),
      adminClient.from('seo_analysis_data').select('*').in('product_id', productIds)
    ])

    console.log(`📊 [PRODUCTS] Enrichment data: market=${marketData?.length || 0}, analysis=${analysisData?.length || 0}, seo=${seoData?.length || 0}`)

    // Create lookup maps for enrichment data
    const marketDataMap = new Map((marketData || []).map(item => [item.product_id, item]))
    const analysisDataMap = new Map((analysisData || []).map(item => [item.product_id, item]))
    const seoDataMap = new Map((seoData || []).map(item => [item.product_id, item]))

    // Transform data to match dashboard interface
    const transformedProducts = (products || []).map((product: any) => {
      // Get primary image or first image
      const primaryImage = product.product_images?.find((img: any) => img.is_primary) || product.product_images?.[0]

      // Get enrichment data for this product
      const marketEnrichment = marketDataMap.get(product.id)
      const analysisEnrichment = analysisDataMap.get(product.id)
      const seoEnrichment = seoDataMap.get(product.id)

      // Calculate progress from current_phase (since pipeline_phases has permission issues)
      const progress = _getProgressFromPhase(product.current_phase, product.status)

      return {
        id: product.id,
        name: product.name || 'Unknown Product',
        model: product.model || 'Unknown Model', 
        status: product.status,
        currentPhase: product.current_phase || 1,
        progress: progress,
        createdAt: product.created_at,
        updatedAt: product.updated_at,
        thumbnailUrl: primaryImage?.image_url,
        error: null,
        
        // PRICING DATA - Merge from products table and enrichment tables
        msrp: marketEnrichment?.msrp || product.msrp,
        amazon_price: marketEnrichment?.amazon_price || product.amazon_price,
        ebay_price: marketEnrichment?.ebay_price || product.ebay_price,
        selling_price: product.selling_price, // User-editable selling price
        
        // URL DATA - Add actual product URLs and search results URLs from market research
        amazon_url: marketEnrichment?.amazon_url || null,
        amazon_search_results_url: marketEnrichment?.amazon_search_results_url || null,
        ebay_url: marketEnrichment?.ebay_url || null,
        ebay_search_results_url: marketEnrichment?.ebay_search_results_url || null,
        
        // PRODUCT SPECIFICATIONS - Use products table fields (analysis enrichment tables are empty)
        description: product.product_description || product.description,
        key_features: analysisEnrichment?.key_features || product.key_features,
        technical_specs: analysisEnrichment?.technical_specs || product.technical_specs,
        dimensions: analysisEnrichment?.dimensions || product.dimensions,
        model_variations: analysisEnrichment?.model_variations || product.model_variations,
        year_released: analysisEnrichment?.year_released || product.year_released,
        key_features_count: product.key_features_count,
        has_technical_specs: product.has_technical_specs,
        
        // PRODUCT CONDITION - User-editable fields
        item_condition: product.item_condition,
        condition_details: product.condition_details,
        sku: product.sku,
        shipping_class: product.shipping_class,
        
        // SEO DATA - Prioritize seo_analysis_data table, fallback to products table
        seo_title: seoEnrichment?.seo_title || product.seo_title,
        meta_description: seoEnrichment?.meta_description || product.meta_description,
        seo_keywords: seoEnrichment?.keywords || product.keywords,
        seo_score: seoEnrichment?.seo_score,
        
        platforms: getPlatformsFromProduct(product),
        brand: product.brand || 'Unknown',
        category: product.category || 'General',
        ai_confidence: product.ai_confidence,
        
        // Include empty phases array (permission issues with pipeline_phases)
        phases: [],
        
        // ENRICHED MARKET DATA - Comprehensive pricing and research info
        marketData: {
          // Primary pricing from products table or enrichment
          msrp: marketEnrichment?.msrp || product.msrp,
          amazonPrice: marketEnrichment?.amazon_price || product.amazon_price,
          ebayPrice: marketEnrichment?.ebay_price || product.ebay_price,
          
          // Additional market research from enrichment
          researchNotes: marketEnrichment?.research_notes,
          brandInfo: marketEnrichment?.brand,
          categoryInfo: marketEnrichment?.category,
          yearInfo: marketEnrichment?.year,
          
          // Data availability flags
          hasMultiplePrices: !!(product.msrp && product.ebay_price && product.amazon_price),
          hasEnrichmentData: !!(marketEnrichment || analysisEnrichment || seoEnrichment),
          hasMarketResearch: !!marketEnrichment,
          hasProductAnalysis: !!analysisEnrichment,
          hasSeoData: !!seoEnrichment
        },
        
        listings: []
      }
    })

    console.log(`📦 [PRODUCTS] Fetched ${transformedProducts.length} products, total: ${count}`)

    return NextResponse.json({
      products: transformedProducts,
      pagination: {
        page,
        limit,
        total: count || 0,
        totalPages: Math.ceil((count || 0) / limit)
      }
    })

  } catch (error) {
    console.error('❌ [PRODUCTS] Error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to fetch products' },
      { status: 500 }
    )
  }
}

// Helper function to calculate progress from pipeline phases
function calculateProgressFromPhases(phases: any[]): number {
  if (!phases || phases.length === 0) return 0
  
  const totalPhases = 4 // We have 4 phases total
  const completedPhases = phases.filter((phase: any) => phase.status === 'completed').length
  const runningPhases = phases.filter((phase: any) => phase.status === 'running')
  
  // Base progress from completed phases
  let progress = (completedPhases / totalPhases) * 100
  
  // Add partial progress for currently running phases
  if (runningPhases.length > 0) {
    // Add 50% of the phase progress for running phases (assuming they're halfway done)
    const runningProgress = (runningPhases.length / totalPhases) * 50
    progress += runningProgress
  }
  
  return Math.min(Math.round(progress), 100)
}

// Helper function to calculate progress based on phase and status (legacy fallback)
function _getProgressFromPhase(phase: number, status: string): number {
  if (status === 'completed') return 100
  if (status === 'error') return Math.max(0, (phase - 1) * 25)
  if (status === 'processing') {
    // Phases 1-4, each represents 25% progress
    return Math.min(100, phase * 25)
  }
  return 0
}

// Helper function to get platforms from product data
function getPlatformsFromProduct(product: any): string[] {
  // Default platforms based on product status
  const platforms = ['wordpress']
  
  if (product.status === 'completed') {
    platforms.push('facebook')
  }
  
  return platforms
} 