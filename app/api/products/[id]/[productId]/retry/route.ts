// API route to retry failed product analysis
import { NextRequest, NextResponse } from 'next/server';
import { getAdminClient } from '@/lib/supabase/admin';

export async function POST(request: NextRequest, { params }: { params: { id: string } }) {
  try {
    const productId = params.id;

    if (!productId) {
      return NextResponse.json({ error: 'Product ID required' }, { status: 400 });
    }

    const adminClient = getAdminClient();

    // Get product details
    const { data: product, error: productError } = await adminClient
      .from('products')
      .select('*')
      .eq('id', productId)
      .single();

    if (productError || !product) {
      return NextResponse.json({ error: 'Product not found' }, { status: 404 });
    }

    // Get product images
    const { data: images, error: imagesError } = await adminClient
      .from('product_images')
      .select('image_url')
      .eq('product_id', productId)
      .order('is_primary', { ascending: false });

    if (imagesError) {
      console.error('Failed to get product images:', imagesError);
    }

    const imageUrls = images?.map(img => img.image_url) || [];

    // Reset product status and phases
    await adminClient
      .from('products')
      .update({
        status: 'processing',
        current_phase: 1,
        is_pipeline_running: true,
        error_message: null
      })
      .eq('id', productId);

    // Reset pipeline phases
    await adminClient
      .from('pipeline_phases')
      .update({
        status: 'pending',
        progress_percentage: 0,
        error_message: null
      })
      .eq('product_id', productId);

    // Set phase 1 to ready to start
    await adminClient
      .from('pipeline_phases')
      .update({
        can_start: true
      })
      .eq('product_id', productId)
      .eq('phase_number', 1);

    // Start background processing again
    const baseUrl = process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:5000';
    
    // Trigger enrichment processing in background
    fetch(`${baseUrl}/api/enrich`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        productModel: product.model || product.name || 'Unknown',
        imageUrls: imageUrls
      })
    }).catch(error => {
      console.error('Background enrichment failed:', error);
    });

    return NextResponse.json({
      success: true,
      message: 'Product analysis restarted'
    });

  } catch (error) {
    console.error('Retry error:', error);
    return NextResponse.json({
      error: 'Failed to retry analysis',
      details: error instanceof Error ? error.message : 'Unknown error'
    }, { status: 500 });
  }
}