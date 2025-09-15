// Simple test API - minimal version first
import { NextRequest, NextResponse } from 'next/server'

export async function GET(request: NextRequest) {
  try {
    console.log('✅ [TEST-API] Basic API test working')
    
    return NextResponse.json({
      message: 'API working',
      timestamp: new Date().toISOString()
    })
  } catch (error) {
    console.error('❌ [TEST-API] Error:', error)
    return NextResponse.json(
      { error: 'Test API failed' },
      { status: 500 }
    )
  }
}