# TWB Product Uploader

## Overview

TWB Product Uploader is an AI-powered e-commerce listing automation platform that transforms product photos into optimized marketplace listings. The application uses computer vision to identify products, enriches data through market research, and generates SEO-optimized content for multi-platform publishing.

The platform operates through a 4-phase pipeline: Product Recognition & Data Capture, Automated Data Enrichment, Intelligent Pricing & Content Generation, and SEO & Publishing. Built with Next.js, it integrates with WooCommerce for e-commerce functionality and uses AI services (Claude/Gemini) for product analysis and content generation.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Frontend Architecture
- **Framework**: Next.js 15 with TypeScript and React 19
- **UI Library**: Tailwind CSS with custom design system using shadcn/ui components
- **State Management**: React hooks with custom state management for upload processes
- **Real-time Updates**: Streaming API responses for live progress tracking
- **Responsive Design**: Mobile-first approach with adaptive layouts

### Backend Architecture
- **API Routes**: Next.js API routes for server-side processing
- **Database**: Supabase (PostgreSQL) with comprehensive product pipeline tables
- **Authentication**: Supabase Auth with middleware-based session management
- **File Storage**: Supabase Storage for product images
- **Background Processing**: Queue-based system for multi-phase product analysis

### AI Integration
- **Primary AI**: Anthropic Claude for comprehensive product analysis
- **Secondary AI**: Google Gemini for additional processing capabilities
- **Computer Vision**: Multi-image analysis for product identification and condition assessment
- **Content Generation**: Automated SEO titles, descriptions, and keyword optimization
- **Pricing Intelligence**: Market research and competitive pricing analysis

### Database Schema
- **Products Table**: Core product information with pipeline status tracking
- **Pipeline Phases**: Individual phase status and progress monitoring
- **Product Analysis Data**: AI-generated product insights and specifications
- **Market Research Data**: MSRP, competitive pricing, and marketplace data
- **SEO Analysis Data**: Optimized content and keyword strategies
- **Product Listing Data**: Final listing configurations for publishing

### Data Processing Pipeline
- **Phase 1**: AI product recognition, brand/model identification, condition assessment
- **Phase 2**: MSRP research, specification gathering, competitive analysis
- **Phase 3**: Dynamic pricing algorithms, content generation, SEO optimization
- **Phase 4**: Multi-platform publishing preparation with WooCommerce integration

### Weight Normalization (October 2025)
- **Universal Weight Conversion**: Automatically converts ALL weight units to pounds
- **Supported Units**: Ounces (oz), Kilograms (kg), Grams (g), Milligrams (mg), Pounds (lbs)
- **Conversion Rates**: 
  - 16 oz = 1 lb
  - 1 kg = 2.20462 lbs
  - 453.592 g = 1 lb
  - 453,592 mg = 1 lb
- **Format Support**: Handles both numeric values and string formats like "7.27 oz", "2.3 kg", "500 g"
- **Consistent Storage**: All weights stored as numeric pounds in database for consistency

### Pricing Strategy (Updated October 2025)
- **Amazon Price**: Lowest price from RapidAPI marketplace search results (up to 20 products analyzed)
- **eBay Price**: Lowest price from eBay API marketplace search results (up to 20 items analyzed)
- **MSRP**: Manufacturer's Suggested Retail Price from AI product research
- **Selling Price**: Manual field editable by users - final price displayed on WooCommerce
- **RapidAPI Integration**: Real-time marketplace data scraping for accurate multi-price analysis
- **WooCommerce Pricing**: Uses MSRP as regular price and "Selling Price" as sale price
- **Marketplace URLs**: "View on Amazon/eBay" buttons use search URLs to show all available options, while price is from the lowest-priced specific product found
- **Price Analytics**: System tracks bottom 5 and top 5 prices for each marketplace (stored but lowest used for pricing)

### Product Management (Updated October 2025)
- **SKU Field**: Added to Condition section for inventory tracking
- **Manual Save Functionality**: Single Save button positioned above Publish button
  - Tracks dirty state across all editable fields (Condition, Condition Details, SKU, Selling Price, Description, SEO Title, Meta Description)
  - Smart merge save: Fetches latest product data before saving to preserve concurrent AI pipeline updates
- **Retry Processing with Context Preservation** (October 2025):
  - Upload hints (name_hint, model_hint, color_hint, no_model_number) stored in products table
  - Product images preserved in product_images table during retry
  - Retry button shows loading spinner and disabled state during reprocessing
  - Retry fetches stored hints and images, triggers fresh AI pipeline from Phase 1
  - Dedicated `/api/retry-pipeline` endpoint handles reprocessing with full upload context
  - All AI-generated fields reset while preserving original upload data for accurate retry
  - Only saves fields that user actually edited (compared to original values)
  - Merges user edits with server updates to prevent data loss
- **Save Status Indicators**: Visual feedback shows "Saving..." and "Saved" states
- **Publish Safeguard**: WooCommerce Publish button disabled until Save is clicked
  - Shows "Save Before Publishing" when user has unsaved changes
  - Prevents publishing stale or incomplete data
- **Realtime Sync**: Local state syncs with AI pipeline updates when user is not actively editing
- **Retry Processing**: Complete regeneration of product data
  - Deletes all related data (analysis, market research, SEO, pipeline phases)
  - Resets product fields while preserving images
  - Restarts pipeline from Phase 1 for fresh processing

### WooCommerce Integration (October 2025)
- **Draft Publishing**: All products published to WooCommerce are created as DRAFT status for review
- **REST API**: Uses WooCommerce REST API v3 with consumer key/secret authentication
- **Database Tracking**: Stores woocommerce_id, woocommerce_url, and published_at for each published product
- **Image Handling**: Images uploaded from Supabase to WordPress Media Library with correct MIME types
  - Supports JPEG, PNG, WebP, and GIF formats
  - MIME type detection from Content-Type headers with case normalization
  - Per-image fallback to direct URLs if upload fails
  - WordPress Media Library IDs used for successfully uploaded images
- **Product Data**: Includes title, description, price, SKU, condition, brand, categories, tags, images, and metadata
- **Bulk Publishing**: Support for publishing multiple products simultaneously from dashboard
- **Error Handling**: Graceful handling of missing optional fields (specifications, categories, tags)

## External Dependencies

### AI Services
- **Anthropic Claude API**: Primary AI for product analysis and content generation
- **Google Gemini AI**: Secondary AI processing capabilities
- **Image Processing**: Multi-image analysis for product identification

### Database and Storage
- **Supabase**: PostgreSQL database with real-time subscriptions
- **Supabase Storage**: Image storage and management
- **Supabase Auth**: User authentication and session management

### E-commerce Integration
- **WooCommerce API**: Product catalog integration and category management
- **WordPress Integration**: Content management and SEO optimization

### Development Tools
- **Tailwind CSS**: Utility-first CSS framework
- **shadcn/ui**: Component library for consistent UI design
- **React Dropzone**: File upload handling
- **Date-fns**: Date manipulation utilities
- **Sonner**: Toast notifications

### Marketplace APIs (Planned)
- **Amazon Product API**: MSRP and pricing data
- **eBay API**: Marketplace pricing and sold listings
- **SerpAPI**: Search engine results for competitive analysis
- **RapidAPI**: Additional marketplace data sources

### Deployment and Performance
- **Vercel**: Primary deployment platform
- **Next.js Image Optimization**: Automatic image optimization
- **Real-time WebSockets**: Live progress updates during processing
- **Background Job Processing**: Queue-based asynchronous task handling