"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import { useDropzone } from "react-dropzone";
import { useRouter } from "next/navigation";
// Image import removed as it's not used
import { Upload, X, Trash2, Camera, CameraOff } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { UploadDialog } from "@/components/upload-dialog";
import { ImageWithLoader } from "@/components/ui/image-with-loader";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { ITEM_CONDITIONS } from "@/lib/types";
import { Textarea } from "@/components/ui/textarea";

export function PhotoUpload() {
  const router = useRouter();
  const [files, setFiles] = useState<File[]>([]);
  const [isDialogOpen, setIsDialogOpen] = useState(false);
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [previewUrls, setPreviewUrls] = useState<string[]>([]);
  const [mounted, setMounted] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [productName, setProductName] = useState<string>("");
  const [manualModelNumber, setManualModelNumber] = useState<string>("");
  const [productColor, setProductColor] = useState<string>("");
  const [noModelNumber, setNoModelNumber] = useState<boolean>(false);
  const [sku, setSku] = useState<string>("");
  const [conditionDetails, setConditionDetails] = useState<string>("");
  const [itemCondition, setItemCondition] = useState<string>("new");
  const [shippingClass, setShippingClass] = useState<string>("No shipping class");
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, [stream]);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    addFilesToCollection(acceptedFiles);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const addFilesToCollection = useCallback((newFiles: File[]) => {
    const maxFileSize = 10 * 1024 * 1024; // 10MB
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    const maxFiles = 10;
    
    const errors: string[] = [];
    
    if (newFiles.length > maxFiles) {
      errors.push(`Maximum ${maxFiles} files allowed`);
    }
    
    newFiles.forEach((file, index) => {
      if (!allowedTypes.includes(file.type)) {
        errors.push(`File ${index + 1}: Invalid file type. Only JPEG, PNG, and WebP are allowed`);
      }
      
      if (file.size > maxFileSize) {
        errors.push(`File ${index + 1}: File size too large. Maximum 10MB allowed`);
      }
    });
    
    if (errors.length > 0) {
      errors.forEach(error => toast.error(error));
      return;
    }

    setFiles((prev) => {
      const totalFiles = prev.length + newFiles.length;
      if (totalFiles > maxFiles) {
        toast.error(`Cannot add ${newFiles.length} files. Maximum ${maxFiles} files allowed. Currently have ${prev.length} files.`);
        return prev;
      }
      
      const updatedFiles = [...prev, ...newFiles];
      const newPreviewUrls = updatedFiles.map((file) => URL.createObjectURL(file));
      setPreviewUrls(newPreviewUrls);
      return updatedFiles;
    });
  }, []);

  const startCamera = async () => {
    setCameraError(null);
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { 
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'environment'
        }
      });
      
      setStream(mediaStream);
      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
    } catch (error) {
      console.error('Camera access error:', error);
      setCameraError('Unable to access camera. Please check permissions and try again.');
      toast.error('Camera access denied or not available');
    }
  };

  const stopCamera = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach(track => track.stop());
      setStream(null);
    }
    setCameraError(null);
  }, [stream]);

  const capturePhoto = useCallback(() => {
    if (!videoRef.current || !canvasRef.current || !stream) {
      toast.error('Camera not ready');
      return;
    }

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const context = canvas.getContext('2d');

    if (!context) {
      toast.error('Unable to capture photo');
      return;
    }

    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    context.drawImage(video, 0, 0, canvas.width, canvas.height);

    canvas.toBlob((blob) => {
      if (!blob) {
        toast.error('Failed to capture photo');
        return;
      }

      const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
      const filename = `camera-photo-${timestamp}.jpg`;
      const file = new File([blob], filename, { type: 'image/jpeg' });

      addFilesToCollection([file]);
      toast.success('Photo captured successfully!');
    }, 'image/jpeg', 0.9);
  }, [stream, addFilesToCollection]);

  const openCamera = () => {
    setIsCameraOpen(true);
    startCamera();
  };

  const closeCamera = () => {
    stopCamera();
    setIsCameraOpen(false);
  };

  useEffect(() => {
    return () => {
      previewUrls.forEach((url) => URL.revokeObjectURL(url));
    };
  }, [previewUrls]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    accept: {
      "image/*": [".jpeg", ".jpg", ".png", ".webp"],
    },
    maxFiles: 10,
    maxSize: 10 * 1024 * 1024, // 10MB
  });

  const removeFile = (indexToRemove: number) => {
    setFiles((prev) => {
      const newFiles = prev.filter((_, index) => index !== indexToRemove);

      if (previewUrls[indexToRemove]) {
        URL.revokeObjectURL(previewUrls[indexToRemove]);
      }

      const newPreviewUrls = previewUrls.filter(
        (_, index) => index !== indexToRemove
      );
      setPreviewUrls(newPreviewUrls);

      return newFiles;
    });
  };

  const clearAllFiles = () => {
    previewUrls.forEach((url) => URL.revokeObjectURL(url));
    setPreviewUrls([]);
    setFiles([]);
    setProductName("");
    setManualModelNumber("");
    setProductColor("");
    setNoModelNumber(false);
    setSku("");
    setConditionDetails("");
    setItemCondition("New");
  };

  const handleUpload = async () => {
    console.log('🚀 [UPLOAD BUTTON CLICKED] Current state values:', {
      sku,
      itemCondition,
      conditionDetails,
      shippingClass,
      productName,
      manualModelNumber
    });
    
    if (files.length === 0) {
      toast.error('Please select at least one image');
      return;
    }

    // Validate required fields
    if (!noModelNumber && !manualModelNumber.trim()) {
      toast.error('Model Number is required (or check "No Model Number")');
      return;
    }

    const maxFileSize = 10 * 1024 * 1024; // 10MB
    const allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/webp'];
    
    const errors: string[] = [];
    files.forEach((file, index) => {
      if (!allowedTypes.includes(file.type)) {
        errors.push(`File ${index + 1}: Invalid file type`);
      }
      if (file.size > maxFileSize) {
        errors.push(`File ${index + 1}: File too large`);
      }
    });
    
    if (errors.length > 0) {
      errors.forEach(error => toast.error(error));
      return;
    }

    setUploading(true);

    try {
      console.log('🚀 Starting upload without authentication...');
      
      const formData = new FormData();
      files.forEach((file) => {
        formData.append("images", file);
      });
      
      // Add upload hints so they can be saved for retry processing
      if (productName.trim()) {
        formData.append("productName", productName.trim());
      }
      if (!noModelNumber && manualModelNumber.trim()) {
        formData.append("manualModel", manualModelNumber.trim());
      }
      if (productColor.trim()) {
        formData.append("productColor", productColor.trim());
      }
      formData.append("noModelNumber", noModelNumber.toString());
      
      // Add condition fields
      console.log('🔍 [PhotoUpload] Condition field values BEFORE appending:', {
        sku: sku || '(empty)',
        itemCondition: itemCondition || '(empty)',
        conditionDetails: conditionDetails || '(empty)',
        shippingClass: shippingClass || '(empty)'
      });
      
      if (sku.trim()) {
        formData.append("sku", sku.trim());
      }
      if (conditionDetails.trim()) {
        formData.append("conditionDetails", conditionDetails.trim());
      }
      formData.append("itemCondition", itemCondition);
      if (shippingClass) {
        formData.append("shippingClass", shippingClass);
      }
      
      console.log('📤 Sending FormData for', files.length, 'files with hints:', {
        productName: productName.trim() || '(none)',
        manualModel: !noModelNumber ? manualModelNumber.trim() : '(none - AI will detect)',
        productColor: productColor.trim(),
        noModelNumber,
        sku: sku || '(empty)',
        itemCondition: itemCondition || '(empty)',
        conditionDetails: conditionDetails || '(empty)',
        shippingClass: shippingClass || '(empty)'
      });

      const response = await fetch('/api/upload', {
        method: 'POST',
        body: formData,
      });

      const responseData = await response.json();

      if (!response.ok) {
        throw new Error(responseData.error || 'Upload failed');
      }

      if (responseData.requiresManualInput) {
        toast.error('❌ Upload failed: AI could not identify the product with sufficient confidence. Please try different images or a clearer photo.');
        clearAllFiles();
      } else {
        toast.success('✅ Product uploaded! AI is analyzing images in the background.');
        clearAllFiles();
        // Scroll to top to make it obvious user can add another product
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }

    } catch (error) {
      console.error('Upload failed:', error);
      const errorMessage = error instanceof Error ? error.message : 'Upload failed';
      toast.error(errorMessage);
    } finally {
      setUploading(false);
    }
  };

  const handleSuccess = () => {
    setIsDialogOpen(false);
    clearAllFiles();
    toast.success('Product processing completed successfully!');
  };



  if (!mounted) {
    return (
      <div className="p-6">
        <div className="border-2 border-dashed rounded-lg p-8 text-center">
          <Upload className="mx-auto h-12 w-12 text-muted-foreground" />
          <p className="mt-2 text-sm text-muted-foreground">Loading upload interface...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Product Images</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* Primary Photo Instructions */}
          <div className="p-4 bg-purple-50 dark:bg-purple-500/10 rounded-lg border border-purple-200 dark:border-purple-500/20">
            <div className="flex items-start gap-3">
              <div className="text-2xl">💡</div>
              <div>
                <h3 className="font-semibold text-purple-900 dark:text-purple-100 mb-1">
                  Tip for Best Results
                </h3>
                <p className="text-sm text-purple-700 dark:text-purple-200">
                  Your <span className="font-medium">first photo</span> should show the product with its <span className="font-medium">box or packaging</span> where the <span className="font-medium">product name is visible</span>. This helps our AI identify your product accurately!
                </p>
              </div>
            </div>
          </div>

          {/* Upload Options */}
          <div className="grid md:grid-cols-2 gap-4">
            {/* File Upload */}
            <div
              {...getRootProps()}
              className={`border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors
                ${isDragActive 
                  ? "border-primary bg-primary/10" 
                  : "border-border hover:border-primary"
                }`}
            >
              <input {...getInputProps()} />
              <Upload className="mx-auto h-12 w-12 text-muted-foreground" />
              <p className="mt-2 text-sm text-muted-foreground">
                {isDragActive ? "Drop files here" : "Drag 'n' drop files or click to browse"}
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Max 10 images, 10MB each • Supports JPEG, PNG, WebP
              </p>
            </div>

            {/* Camera */}
            <div className="border-2 border-dashed rounded-lg p-6 text-center">
              <Camera className="mx-auto h-12 w-12 text-muted-foreground" />
              <p className="mt-2 text-sm text-muted-foreground">
                Take photos with your camera
              </p>
              <Button 
                onClick={openCamera}
                variant="outline"
                className="mt-3"
                disabled={uploading}
              >
                <Camera className="h-4 w-4 mr-2" />
                Open Camera
              </Button>
            </div>
          </div>

          {/* Required Product Information */}
          {files.length > 0 && (
            <div className="p-4 bg-blue-50 dark:bg-blue-500/10 rounded-lg border border-blue-200 dark:border-blue-500/20">
              <div className="space-y-4">
                <div>
                  <Label htmlFor="product-name" className="text-sm font-medium text-blue-800 dark:text-blue-200">
                    Product Name (Optional)
                  </Label>
                  <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                    Helps AI identify and research the product along with the model number
                  </p>
                  <Input
                    id="product-name"
                    value={productName}
                    onChange={(e) => setProductName(e.target.value)}
                    placeholder="e.g. Apple iPhone, Samsung TV, Sony Headphones, etc."
                    className="bg-white dark:bg-white/5 mt-2"
                    disabled={uploading}
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-2">
                    <Label htmlFor="manual-model" className="text-sm font-medium text-blue-800 dark:text-blue-200">
                      Model Number {!noModelNumber && '*'}
                    </Label>
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        id="no-model-checkbox"
                        checked={noModelNumber}
                        onChange={(e) => {
                          setNoModelNumber(e.target.checked);
                          if (e.target.checked) {
                            setManualModelNumber('');
                          }
                        }}
                        className="h-4 w-4 rounded border-blue-300 text-blue-600 focus:ring-blue-500"
                        disabled={uploading}
                      />
                      <Label htmlFor="no-model-checkbox" className="text-xs text-blue-700 dark:text-blue-300 cursor-pointer">
                        No Model Number
                      </Label>
                    </div>
                  </div>
                  <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                    {noModelNumber ? 'Let our AI identify the product from your photos' : 'Specify the exact product model for accurate results'}
                  </p>
                  <Input
                    id="manual-model"
                    value={manualModelNumber}
                    onChange={(e) => setManualModelNumber(e.target.value)}
                    placeholder={noModelNumber ? "AI will identify from photos..." : "e.g. iPhone 15 Pro 128GB, Samsung Galaxy S24 Ultra, etc."}
                    className={`mt-2 ${noModelNumber ? 'opacity-50 cursor-not-allowed bg-neutral-100 dark:bg-neutral-800' : 'bg-white dark:bg-white/5'}`}
                    disabled={uploading || noModelNumber}
                    required={!noModelNumber}
                  />
                  {noModelNumber && (
                    <div className="mt-3 p-3 bg-amber-50 dark:bg-amber-500/10 rounded-md border border-amber-200 dark:border-amber-500/20">
                      <div className="flex items-start gap-2">
                        <span className="text-lg">📸</span>
                        <div>
                          <p className="text-xs font-medium text-amber-900 dark:text-amber-100 mb-1">
                            Important Reminder
                          </p>
                          <p className="text-xs text-amber-700 dark:text-amber-200">
                            Make sure your first photo clearly shows the <span className="font-medium">product name and packaging</span>. This gives the AI the information it needs to identify your product correctly!
                          </p>
                        </div>
                      </div>
                    </div>
                  )}
                </div>
                
                <div>
                  <Label htmlFor="product-color" className="text-sm font-medium text-blue-800 dark:text-blue-200">
                    Product Color (Optional)
                  </Label>
                  <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                    Specify the main color of the product
                  </p>
                  <Input
                    id="product-color"
                    value={productColor}
                    onChange={(e) => setProductColor(e.target.value)}
                    placeholder="e.g. Black, White, Silver, Blue, etc."
                    className="bg-white dark:bg-white/5 mt-2"
                    disabled={uploading}
                  />
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <Label htmlFor="item-condition" className="text-sm font-medium text-blue-800 dark:text-blue-200">
                      Item Condition
                    </Label>
                    <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                      Select the overall condition of the item
                    </p>
                    <select
                      id="item-condition"
                      value={itemCondition}
                      onChange={(e) => setItemCondition(e.target.value)}
                      className="w-full mt-2 px-3 py-2 bg-neutral-100 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-600 rounded-md text-neutral-800 dark:text-neutral-200 text-sm"
                      disabled={uploading}
                    >
                      {ITEM_CONDITIONS.map((cond) => (
                        <option key={cond.value} value={cond.value}>
                          {cond.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <Label htmlFor="sku" className="text-sm font-medium text-blue-800 dark:text-blue-200">
                      SKU (Optional)
                    </Label>
                    <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                      Your inventory tracking number
                    </p>
                    <Input
                      id="sku"
                      value={sku}
                      onChange={(e) => setSku(e.target.value)}
                      placeholder="Enter SKU..."
                      className="bg-white dark:bg-white/5 mt-2"
                      disabled={uploading}
                    />
                  </div>
                </div>

                <div>
                  <Label htmlFor="condition-details" className="text-sm font-medium text-blue-800 dark:text-blue-200">
                    Condition Details (Optional)
                  </Label>
                  <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                    Describe any specific condition details, flaws, or notes
                  </p>
                  <Textarea
                    id="condition-details"
                    value={conditionDetails}
                    onChange={(e) => setConditionDetails(e.target.value)}
                    placeholder="e.g., Minor scratches on back, Missing original box, etc."
                    className="bg-white dark:bg-white/5 mt-2 h-20 resize-none"
                    disabled={uploading}
                  />
                </div>

                <div>
                  <Label htmlFor="shipping-class" className="text-sm font-medium text-blue-800 dark:text-blue-200">
                    Shipping Class (Optional)
                  </Label>
                  <p className="text-xs text-blue-600 dark:text-blue-400 mt-1">
                    Select the shipping class for this item
                  </p>
                  <select
                    id="shipping-class"
                    value={shippingClass}
                    onChange={(e) => {
                      console.log('🚢 [SHIPPING] Dropdown changed to:', e.target.value);
                      setShippingClass(e.target.value);
                    }}
                    className="w-full mt-2 px-3 py-2 bg-neutral-100 dark:bg-neutral-800 border border-neutral-300 dark:border-neutral-600 rounded-md text-neutral-800 dark:text-neutral-200 text-sm"
                    disabled={uploading}
                  >
                    <option value="No shipping class">No shipping class</option>
                    <option value="Heavy">Heavy</option>
                    <option value="Local Pickup">Local Pickup</option>
                    <option value="NO FLAT RATE">NO FLAT RATE</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* Selected Files */}
          {files.length > 0 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-medium">
                  Selected Files ({files.length}/10)
                </h3>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearAllFiles}
                  className="text-destructive hover:text-destructive"
                  disabled={uploading}
                >
                  <Trash2 className="h-4 w-4 mr-2" />
                  Clear All
                </Button>
              </div>
              
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {files.map((file, index) => (
                  <div
                    key={`${file.name}-${index}`}
                    className="relative group border rounded-lg overflow-hidden"
                  >
                    {index === 0 && (
                      <Badge variant="default" className="absolute top-2 left-2 z-10 text-xs">
                        Primary
                      </Badge>
                    )}
                    
                    {file.name.startsWith('camera-photo-') && (
                      <Badge variant="outline" className="absolute top-2 right-8 z-10 text-xs">
                        📷
                      </Badge>
                    )}
                    
                    <div className="aspect-square relative">
                      <ImageWithLoader
                        src={previewUrls[index]}
                        alt={`Preview of ${file.name}`}
                        className="w-full h-full object-cover"
                        containerClassName="w-full h-full"
                        showSkeleton={true}
                      />
                    </div>

                    <div className="p-2">
                      <p className="text-xs text-muted-foreground truncate">
                        {file.name.startsWith('camera-photo-') ? 'Camera Photo' : file.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {(file.size / 1024 / 1024).toFixed(2)} MB
                      </p>
                    </div>

                    <Button
                      variant="destructive"
                      size="sm"
                      onClick={() => removeFile(index)}
                      className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity h-6 w-6 p-0"
                      disabled={uploading}
                    >
                      <X className="h-3 w-3" />
                    </Button>
                  </div>
                ))}
              </div>

              <div className="flex justify-center">
                <Button 
                  onClick={handleUpload} 
                  size="lg"
                  disabled={uploading}
                >
                  {uploading ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white mr-2" />
                      Processing...
                    </>
                  ) : (
                    <>
                      <Upload className="h-4 w-4 mr-2" />
                      Start Processing
                    </>
                  )}
                </Button>
              </div>
            </div>
          )}
        </CardContent>
      </Card>



      {/* Camera Modal */}
      <Dialog open={isCameraOpen} onOpenChange={closeCamera}>
        <DialogContent className="max-w-4xl">
          <DialogHeader>
            <DialogTitle>Take Product Photos</DialogTitle>
          </DialogHeader>
          
          <div className="space-y-4">
            {cameraError ? (
              <div className="flex items-center justify-center h-64 bg-muted rounded-lg">
                <div className="text-center">
                  <CameraOff className="h-12 w-12 mx-auto text-muted-foreground mb-2" />
                  <p className="text-sm text-muted-foreground">{cameraError}</p>
                  <Button onClick={startCamera} variant="outline" className="mt-2">
                    <Camera className="h-4 w-4 mr-2" />
                    Try Again
                  </Button>
                </div>
              </div>
            ) : (
              <>
                <div className="relative bg-black rounded-lg overflow-hidden">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-auto max-h-96 object-cover"
                  />
                  {stream && (
                    <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2">
                      <Button 
                        onClick={capturePhoto}
                        size="lg"
                        className="rounded-full h-16 w-16 p-0"
                      >
                        <Camera className="h-6 w-6" />
                      </Button>
                    </div>
                  )}
                </div>

                <div className="text-center text-sm text-muted-foreground">
                  <p>Position your product in the camera view and click the camera button to capture</p>
                </div>

                <div className="flex justify-between">
                  <Button variant="outline" onClick={closeCamera}>
                    Close Camera
                  </Button>
                  <div className="text-sm text-muted-foreground">
                    Photos captured: {files.filter(f => f.name.startsWith('camera-photo-')).length}
                  </div>
                </div>
              </>
            )}
          </div>

          <canvas ref={canvasRef} className="hidden" />
        </DialogContent>
      </Dialog>

      <UploadDialog
        isOpen={isDialogOpen}
        onClose={() => setIsDialogOpen(false)}
        onSuccess={handleSuccess}
        files={files}
        productName={productName}
        manualModelNumber={manualModelNumber}
        sku={sku}
        itemCondition={itemCondition}
        conditionDetails={conditionDetails}
        shippingClass={shippingClass}
      />
    </div>
  );
}