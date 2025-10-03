-- =====================================================
-- UPDATE PRICING FIELDS MIGRATION
-- =====================================================
-- This migration updates the pricing structure to support:
-- 1. Compare At Price (renamed from competitive_price)
-- 2. Selling Price (new manual field)
-- =====================================================

-- Rename competitive_price to compare_at_price
ALTER TABLE market_research_data 
RENAME COLUMN competitive_price TO compare_at_price;

-- Update the index name
DROP INDEX IF EXISTS idx_market_research_competitive_price;
CREATE INDEX IF NOT EXISTS idx_market_research_compare_at_price 
ON market_research_data(compare_at_price) WHERE compare_at_price IS NOT NULL;

-- Add selling_price field to market_research_data table
ALTER TABLE market_research_data 
ADD COLUMN IF NOT EXISTS selling_price DECIMAL(10,2);

-- Add index for selling_price
CREATE INDEX IF NOT EXISTS idx_market_research_selling_price 
ON market_research_data(selling_price) WHERE selling_price IS NOT NULL;

-- Add comments for documentation
COMMENT ON COLUMN market_research_data.compare_at_price IS 'Compare At Price - average of top 5 Amazon prices for comparison';
COMMENT ON COLUMN market_research_data.selling_price IS 'Manual selling price set by user - this is the final price displayed on WooCommerce';

-- Success message
DO $$
BEGIN
    RAISE NOTICE '✅ Pricing fields migration completed successfully!';
    RAISE NOTICE '📊 Renamed competitive_price to compare_at_price';
    RAISE NOTICE '💰 Added selling_price field for manual price setting';
END $$;
