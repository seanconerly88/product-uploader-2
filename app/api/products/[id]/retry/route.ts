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
    // NOTE: Upload hints (name_hint, model_hint, color_hint, no_model_number) are preserved
    // and images remain in product_images table - Phase 1 will use these for reprocessing
    console.log(`🔄 [RETRY] Resetting product to initial state (preserving hints & images)...`)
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
        
        // PRESERVED (not reset):
        // - name_hint, model_hint, color_hint, no_model_number (upload hints)
        // - product_images table (images)
        // These will be used by Phase 1 during reprocessing
      })
      .eq('id', productId)

    // Step 3: Recreate pipeline phases
    console.log(`📋 [RETRY] Creating fresh pipeline phases...`)
    const phases = [
      { phase_number: 1, phase_name: 'Product Analysis', can_start: true, status: 'pending' },
      { phase_number: 2, phase_name: 'Market Research', can_start: false, status: 'pending' },
      { phase_number: 3, phase_name: 'Listing Generation', can_start: false, status: 'pending' },
      { phase_number: 4, phase_name: 'Publication & Monitoring', can_start: false, status: 'pending' }
    ]

    const { error: phasesError } = await supabase
      .from('pipeline_phases')
      .insert(
        phases.map(phase => ({
          product_id: productId,
          ...phase
        }))
      )

    if (phasesError) {
      throw new Error(`Failed to create pipeline phases: ${phasesError.message}`)
    }

    // Step 4: Start fresh processing from Phase 1
    console.log(`🚀 [RETRY] Starting fresh processing from Phase 1...`)
    await supabase
      .from('products')
      .update({
        status: 'processing',
        is_pipeline_running: true,
        current_phase: 1
      })
      .eq('id', productId)

    await supabase
      .from('pipeline_phases')
      .update({
        status: 'running',
        started_at: new Date().toISOString(),
        progress_percentage: 0
      })
      .eq('product_id', productId)
      .eq('phase_number', 1)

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