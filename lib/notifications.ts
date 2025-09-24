// Global notification system for product processing alerts
import { toast } from "sonner";

export interface ProductNotification {
  productId: string;
  productName: string;
  type: 'success' | 'error' | 'retry';
  message?: string;
}

export class NotificationService {
  private static instance: NotificationService;
  
  static getInstance(): NotificationService {
    if (!NotificationService.instance) {
      NotificationService.instance = new NotificationService();
    }
    return NotificationService.instance;
  }

  /**
   * Show success notification when product analysis completes
   */
  showProductReady(productName: string) {
    toast.success(`${productName} Ready For Review`, {
      description: "Click to view in dashboard",
      action: {
        label: "View",
        onClick: () => {
          window.location.href = "/dashboard";
        }
      },
      duration: 8000, // Show for 8 seconds
    });
  }

  /**
   * Show error notification when product analysis fails
   */
  showProductFailed(productName: string) {
    toast.error(`${productName} Analysis Failed`, {
      description: "Processing encountered an error",
      action: {
        label: "View Dashboard", 
        onClick: () => {
          window.location.href = "/dashboard";
        }
      },
      duration: 10000, // Show for 10 seconds for errors
    });
  }

  /**
   * Show notification when product card is created
   */
  showProductCardCreated(productName: string) {
    toast.success("Product Card Created in Dashboard", {
      description: `${productName} is being processed. Ready for new product.`,
      action: {
        label: "Go to Dashboard",
        onClick: () => {
          window.location.href = "/dashboard";
        }
      },
      duration: 5000,
    });
  }

  /**
   * Show retry notification 
   */
  showRetryStarted(productName: string) {
    toast.info(`Retrying analysis for ${productName}`, {
      description: "Processing started again",
      duration: 4000,
    });
  }

  /**
   * Show processing started notification
   */
  showProcessingStarted(productName: string) {
    toast.info(`Processing ${productName}`, {
      description: "Analysis pipeline started",
      duration: 3000,
    });
  }
}

export const notificationService = NotificationService.getInstance();