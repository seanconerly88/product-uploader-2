-- FlipForge Database Setup - Missing Tables Creation
-- Run this in your Supabase SQL Editor

-- 1. Create product_analysis_data table (AI product recognition results)
CREATE TABLE IF NOT EXISTS product_analysis_data (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL,
  product_name TEXT,
  model TEXT,
  confidence DECIMAL,
  item_condition TEXT,
  condition_details TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 2. Create market_research_data table (pricing and competitive analysis)
CREATE TABLE IF NOT EXISTS market_research_data (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL,
  amazon_price DECIMAL,
  amazon_url TEXT,
  ebay_price DECIMAL,
  ebay_url TEXT,
  msrp DECIMAL,
  competitive_price DECIMAL,
  brand TEXT,
  category TEXT,
  year TEXT,
  weight TEXT,
  dimensions TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  -- Enhanced Amazon data
  amazon_prime_available BOOLEAN,
  amazon_seller_type TEXT,
  amazon_rating DECIMAL,
  amazon_review_count INTEGER,
  amazon_search_results_url TEXT,
  -- Enhanced eBay data  
  ebay_new_price_min DECIMAL,
  ebay_new_price_max DECIMAL,
  ebay_used_price_min DECIMAL,
  ebay_used_price_max DECIMAL,
  ebay_recent_sold_average DECIMAL,
  ebay_search_results_url TEXT,
  ebay_sold_listings_url TEXT,
  -- Other market data (stored as JSON)
  other_retailers_data JSONB,
  target_demographics TEXT[],
  seasonal_demand_pattern TEXT,
  complementary_products TEXT[],
  key_selling_points TEXT[],
  logistics_data JSONB,
  pricing_recommendation JSONB
);

-- 3. Create seo_analysis_data table (SEO optimization results)
CREATE TABLE IF NOT EXISTS seo_analysis_data (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL,
  seo_title TEXT,
  url_slug TEXT,
  meta_description TEXT,
  keywords TEXT[],
  tags TEXT[],
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 4. Create product_listing_data table (final listing preparation)
CREATE TABLE IF NOT EXISTS product_listing_data (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL,
  product_title TEXT,
  price DECIMAL,
  publishing_status TEXT,
  brand TEXT,
  category TEXT,
  item_condition TEXT,
  product_description TEXT,
  key_features TEXT[],
  channels JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 5. Create pipeline_logs table (system activity tracking)
CREATE TABLE IF NOT EXISTS pipeline_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL,
  phase_number INTEGER,
  action TEXT NOT NULL,
  details JSONB,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- 6. Create background_jobs table (for async processing)
CREATE TABLE IF NOT EXISTS background_jobs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID,
  job_type TEXT NOT NULL,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'running', 'completed', 'failed')),
  payload JSONB,
  result JSONB,
  error_message TEXT,
  attempts INTEGER DEFAULT 0,
  max_attempts INTEGER DEFAULT 3,
  scheduled_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  started_at TIMESTAMP WITH TIME ZONE,
  completed_at TIMESTAMP WITH TIME ZONE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Add indexes for better performance
CREATE INDEX IF NOT EXISTS idx_product_analysis_data_product_id ON product_analysis_data(product_id);
CREATE INDEX IF NOT EXISTS idx_market_research_data_product_id ON market_research_data(product_id);
CREATE INDEX IF NOT EXISTS idx_seo_analysis_data_product_id ON seo_analysis_data(product_id);
CREATE INDEX IF NOT EXISTS idx_product_listing_data_product_id ON product_listing_data(product_id);
CREATE INDEX IF NOT EXISTS idx_pipeline_logs_product_id ON pipeline_logs(product_id);
CREATE INDEX IF NOT EXISTS idx_pipeline_logs_phase_number ON pipeline_logs(phase_number);
CREATE INDEX IF NOT EXISTS idx_background_jobs_status ON background_jobs(status);
CREATE INDEX IF NOT EXISTS idx_background_jobs_product_id ON background_jobs(product_id);

-- Add Row Level Security (RLS) policies
ALTER TABLE product_analysis_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE market_research_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE seo_analysis_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_listing_data ENABLE ROW LEVEL SECURITY;
ALTER TABLE pipeline_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE background_jobs ENABLE ROW LEVEL SECURITY;

-- Note: You'll need to add RLS policies based on your authentication setup
-- Example policies (adjust based on your user authentication):
/*
CREATE POLICY "Users can view their own product analysis" ON product_analysis_data
  FOR SELECT USING (product_id IN (SELECT id FROM products WHERE user_id = auth.uid()));

CREATE POLICY "Users can insert their own product analysis" ON product_analysis_data
  FOR INSERT WITH CHECK (product_id IN (SELECT id FROM products WHERE user_id = auth.uid()));

-- Repeat similar policies for other tables...
*/