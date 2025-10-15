// app/api/retry-pipeline/route.ts
import { NextRequest, NextResponse } from 'next/server'
import { getAdminClient } from '@/lib/supabase/admin'
import { runPipelinePhasesInBackground } from '../upload/route'

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const { productId, productName, model, brand, category, color, noModelNumber, imageUrls } = body

    console.log(`🔄 [RETRY-PIPELINE] Starting full pipeline for product ${productId}`)
    console.log(`💡 [RETRY-PIPELINE] Using hints from database:`, { productName, model, color, noModelNumber })
    console.log(`📸 [RETRY-PIPELINE] Processing ${imageUrls.length} stored images`)

    const supabase = getAdminClient()
    const product = { id: productId }

    // Use the REAL pipeline function from upload route
    // This will run ALL 4 phases with the stored hints and images
    runPipelinePhasesInBackground({
      product,
      productName,
      model,
      brand,
      category,
      imageUrls,
      supabase
    })

    console.log(`✅ [RETRY-PIPELINE] Full pipeline triggered successfully for product ${productId}`)

    return NextResponse.json({
      success: true,
      message: 'Retry pipeline started - running all 4 phases with stored hints and images'
    })

  } catch (error) {
    console.error('❌ [RETRY-PIPELINE] Error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Failed to start retry pipeline' },
      { status: 500 }
    )
  }
}
