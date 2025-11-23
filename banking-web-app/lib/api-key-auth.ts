import { NextRequest, NextResponse } from 'next/server';
import { corsResponse } from './cors';

/**
 * Require API key authentication for internal endpoints
 * 
 * @param request - Next.js request object
 * @returns Error response if API key is missing or invalid, null otherwise
 */
export function requireApiKey(request: NextRequest): NextResponse | null {
  const apiKey = request.headers.get('X-API-Key');
  const expectedApiKey = process.env.INTERNAL_API_KEY;

  if (!expectedApiKey) {
    console.error('INTERNAL_API_KEY environment variable not set');
    return corsResponse(
      { error: 'Internal API key not configured' },
      500
    );
  }

  if (!apiKey) {
    return corsResponse(
      { error: 'X-API-Key header is required' },
      401
    );
  }

  if (apiKey !== expectedApiKey) {
    return corsResponse(
      { error: 'Invalid API key' },
      401
    );
  }

  return null; // API key is valid
}


