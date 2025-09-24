// Product card component with retry functionality for failed analyses
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { notificationService } from "@/lib/notifications";
import { RefreshCw, AlertCircle } from "lucide-react";

interface ProductCardProps {
  product: {
    id: string;
    name: string;
    model: string;
    status: string;
    currentPhase: number;
    progress: number;
    thumbnailUrl?: string;
    error?: string;
    createdAt: string;
  };
  onClick?: () => void;
}

export function ProductCard({ product, onClick }: ProductCardProps) {
  const [isRetrying, setIsRetrying] = useState(false);

  const isClickable = product.status === 'completed';
  const isFailed = product.status === 'error' || product.error;

  const handleRetryAnalysis = async (e: React.MouseEvent) => {
    e.stopPropagation(); // Prevent card click
    
    setIsRetrying(true);
    try {
      const response = await fetch(`/api/products/${product.id}/retry`, {
        method: 'POST',
      });

      if (response.ok) {
        notificationService.showRetryStarted(product.name);
      } else {
        const error = await response.json();
        throw new Error(error.message || 'Retry failed');
      }
    } catch (error) {
      console.error('Retry failed:', error);
      notificationService.showProductFailed(product.name);
    } finally {
      setIsRetrying(false);
    }
  };

  const getStatusBadge = () => {
    if (isFailed) {
      return <Badge variant="destructive" className="flex items-center gap-1">
        <AlertCircle className="h-3 w-3" />
        Analysis Failed
      </Badge>;
    }

    switch (product.status) {
      case 'completed':
        return <Badge variant="default" className="bg-green-100 text-green-800">Completed</Badge>;
      case 'processing':
        return <Badge variant="secondary">Processing</Badge>;
      case 'uploaded':
        return <Badge variant="outline">Analyzing</Badge>;
      default:
        return <Badge variant="outline">{product.status}</Badge>;
    }
  };

  return (
    <Card 
      className={`relative overflow-hidden transition-all duration-200 ${
        isClickable 
          ? 'cursor-pointer hover:shadow-md hover:scale-[1.02]' 
          : 'cursor-default opacity-75'
      } ${isFailed ? 'border-red-200 bg-red-50/50' : ''}`}
      onClick={isClickable ? onClick : undefined}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between mb-3">
          <div className="flex-1 min-w-0">
            <h3 className="font-semibold text-sm truncate mb-1">
              {product.name}
            </h3>
            <p className="text-xs text-muted-foreground truncate">
              {product.model}
            </p>
          </div>
          {product.thumbnailUrl && (
            <img
              src={product.thumbnailUrl}
              alt={product.name}
              className="w-12 h-12 object-cover rounded-md ml-3"
            />
          )}
        </div>

        <div className="flex items-center justify-between">
          {getStatusBadge()}
          
          {isFailed && (
            <Button
              variant="outline"
              size="sm"
              onClick={handleRetryAnalysis}
              disabled={isRetrying}
              className="ml-2 text-xs"
            >
              {isRetrying ? (
                <>
                  <RefreshCw className="h-3 w-3 mr-1 animate-spin" />
                  Retrying...
                </>
              ) : (
                <>
                  <RefreshCw className="h-3 w-3 mr-1" />
                  Retry Analysis
                </>
              )}
            </Button>
          )}
        </div>

        {!isFailed && product.status !== 'completed' && (
          <div className="mt-3">
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div
                className="bg-blue-600 h-2 rounded-full transition-all duration-300"
                style={{ width: `${product.progress}%` }}
              />
            </div>
            <p className="text-xs text-muted-foreground mt-1">
              Phase {product.currentPhase}/4 • {product.progress}%
            </p>
          </div>
        )}

        {isFailed && product.error && (
          <div className="mt-3 p-2 bg-red-100 rounded-md">
            <p className="text-xs text-red-600">{product.error}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}