import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@/lib/supabase/client';

export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const productId = params.id;
    const updates = await request.json();
    
    console.log('💾 [API SAVE] Saving product:', productId);
    console.log('💾 [API SAVE] Updates:', updates);
    
    const supabase = createServerClient();
    
    // Update the product with only the provided fields
    const { data, error } = await supabase
      .from('products')
      .update({
        ...updates,
        updated_at: new Date().toISOString()
      })
      .eq('id', productId)
      .select()
      .single();
    
    if (error) {
      console.error('❌ [API SAVE] Failed to save:', error);
      return NextResponse.json(
        { error: error.message },
        { status: 500 }
      );
    }
    
    console.log('✅ [API SAVE] Saved successfully');
    return NextResponse.json({ success: true, product: data });
    
  } catch (error) {
    console.error('❌ [API SAVE] Exception:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
