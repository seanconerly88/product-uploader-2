// Global notification listener for product status changes
"use client";

import { useEffect } from "react";
import { supabase } from "@/lib/supabase/client";
import { notificationService } from "@/lib/notifications";

export function GlobalNotificationListener() {
  useEffect(() => {
    // Listen for product status changes
    const subscription = supabase
      .channel('global_product_notifications')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'products',
        },
        (payload: any) => {
          const newProduct = payload.new;
          const oldProduct = payload.old;
          
          // Show notification when product completes processing
          if (newProduct.status === 'completed' && oldProduct.status !== 'completed') {
            console.log('🎉 [NOTIFICATIONS] Product completed:', newProduct.name);
            notificationService.showProductReady(newProduct.name);
          }
          
          // Show notification when product fails
          if (newProduct.status === 'error' && oldProduct.status !== 'error') {
            console.log('❌ [NOTIFICATIONS] Product failed:', newProduct.name);
            notificationService.showProductFailed(newProduct.name);
          }
        }
      )
      .subscribe((status: string) => {
        console.log('📡 [NOTIFICATIONS] Global subscription status:', status);
      });

    // Listen for pipeline phase completions to show progress
    const phaseSubscription = supabase
      .channel('global_phase_notifications')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'pipeline_phases',
        },
        async (payload: any) => {
          const newPhase = payload.new;
          const oldPhase = payload.old;
          
          // When phase 4 completes, the product is ready
          if (newPhase.phase_number === 4 && 
              newPhase.status === 'completed' && 
              oldPhase.status !== 'completed') {
            
            // Get product name from database
            try {
              const { data: product } = await supabase
                .from('products')
                .select('name')
                .eq('id', newPhase.product_id)
                .single();
                
              if (product) {
                console.log('🎯 [NOTIFICATIONS] Phase 4 completed for:', product.name);
                notificationService.showProductReady(product.name);
              }
            } catch (error) {
              console.error('Failed to get product name for notification:', error);
            }
          }
        }
      )
      .subscribe((status: string) => {
        console.log('📡 [NOTIFICATIONS] Phase subscription status:', status);
      });

    return () => {
      subscription.unsubscribe();
      phaseSubscription.unsubscribe();
    };
  }, []);

  // This component doesn't render anything - it just listens for events
  return null;
}