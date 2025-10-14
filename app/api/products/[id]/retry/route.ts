// app/api/products/[id]/retry/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { getAdminClient } from '@/lib/supabase/admin'

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const resolvedParams = await params;
    const supabase = getAdminClient()
    const productId = resolvedParams.id

    console.log(`🔄 [RETRY] Starting fresh retry for product: ${productId}`)

    // Get current product to verify it exists
    const { data: product } = await supabase
      .from('products')
      .select('*')
      .eq('id', productId)
      .single()

    if (!product) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 })
    }

    // Step 1: Delete all related data (fresh start)
    console.log(`🗑️ [RETRY] Deleting related data...`)
    await Promise.all([
      supabase.from('market_research_data').delete().eq('product_id', productId),
      supabase.from('product_analysis_data').delete().eq('product_id', productId),
      supabase.from('seo_analysis_data').delete().eq('product_id', productId),
      supabase.from('product_listing_data').delete().eq('product_id', productId),
      supabase.from('pipeline_phases').delete().eq('product_id', productId),
      supabase.from('pipeline_logs').delete().eq('product_id', productId)
    ])

    // Step 2: Reset product to uploaded state with null fields (fresh card)
    console.log(`🔄 [RETRY] Resetting product to initial state...`)
    await supabase
      .from('products')
      .update({
        // Reset all AI-generated fields
        name: null,
        brand: null,
        model: null,
        category: null,
        description: null,
        product_description: null,
        key_features: null,
        technical_specs: null,
        dimensions: null,
        ai_confidence: null,
        
        // Reset condition and pricing
        item_condition: null,
        condition_details: null,
        sku: null,
        selling_price: null,
        
        // Reset SEO fields
        seo_title: null,
        meta_description: null,
        url_slug: null,
        keywords: null,
        
        // Reset WooCommerce publishing
        woocommerce_id: null,
        woocommerce_url: null,
        published_at: null,
        
        // Reset processing state
        status: 'uploaded',
        current_phase: 1,
        error_message: null,
        error_phase: null,
        is_pipeline_running: false,
        
        // Update timestamp
        updated_at: new Date().toISOString()
      })
      .eq('id', productId)

    // Step 3: Start fresh processing from Phase 1
    console.log(`🚀 [RETRY] Starting fresh processing from Phase 1...`)
    const { data: _phaseId, error: phaseError } = await supabase
      .rpc('start_phase', {
        p_product_id: productId,
        p_phase_number: 1
      })

    if (phaseError) {
      throw new Error(`Failed to start fresh processing: ${phaseError.message}`)
    }

    console.log(`✅ [RETRY] Fresh retry started successfully for product: ${productId}`)

    return NextResponse.json({
      success: true,
      message: 'Product reset successfully. Starting fresh processing from Phase 1...'
    })

  } catch (error) {
    console.error('❌ [RETRY] Retry error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Retry failed' },
      { status: 500 }
    )
  }
}