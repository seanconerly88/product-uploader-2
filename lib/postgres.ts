import { Pool } from 'pg'

let pool: Pool | null = null

function getPool() {
  if (!pool) {
    // For Supabase hosted databases, we need the direct connection URL
    // Format: postgresql://postgres.[PROJECT_REF]:[PASSWORD]@[HOST]:5432/postgres
    const connectionString = process.env.SUPABASE_DB_URL
    
    if (!connectionString) {
      throw new Error(
        'SUPABASE_DB_URL not found. Please add it to your environment variables.\n' +
        'You can find it in Supabase Dashboard → Settings → Database → Connection string (Direct connection)'
      )
    }
    
    pool = new Pool({
      connectionString,
      ssl: { rejectUnauthorized: false }
    })
  }
  return pool
}

export interface InsertProductParams {
  user_id: string
  name: string
  model: string
  brand: string
  category: string
  status: string
  current_phase: number
  is_pipeline_running: boolean
  ai_confidence: number
  sku?: string | null
  condition_details?: string | null
  item_condition?: string | null
}

export async function insertProductDirect(params: InsertProductParams) {
  const client = await getPool().connect()
  
  try {
    const result = await client.query(
      `INSERT INTO products (
        user_id, name, model, brand, category, status,
        current_phase, is_pipeline_running, ai_confidence,
        sku, condition_details, item_condition
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)
      RETURNING *`,
      [
        params.user_id,
        params.name,
        params.model,
        params.brand,
        params.category,
        params.status,
        params.current_phase,
        params.is_pipeline_running,
        params.ai_confidence,
        params.sku || null,
        params.condition_details || null,
        params.item_condition || null
      ]
    )
    
    return result.rows[0]
  } finally {
    client.release()
  }
}
