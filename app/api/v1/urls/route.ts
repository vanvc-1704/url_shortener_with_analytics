import { NextRequest, NextResponse } from 'next/server';
import { saveUrl, slugExists } from '@/lib/url-storage';

// Types for URL shortening
interface CreateUrlRequest {
  original_url: string;
  custom_slug?: string;
}

interface CreateUrlResponse {
  id: string;
  slug: string;
  short_url: string;
  original_url: string;
  created_at: string;
  clicks: number;
}

// Generate a random slug if not provided
function generateSlug(): string {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return result;
}

// Validate URL format
function isValidUrl(url: string): boolean {
  try {
    new URL(url);
    return true;
  } catch {
    return false;
  }
}

// Validate custom slug format
function isValidSlug(slug: string): boolean {
  // Allow alphanumeric and hyphens, 3-50 characters
  return /^[a-zA-Z0-9-]{3,50}$/.test(slug);
}

/**
 * POST /api/v1/urls
 * Create a new shortened URL
 *
 * Request body:
 * {
 *   "original_url": "https://example.com/very/long/url",
 *   "custom_slug": "my-link" (optional)
 * }
 *
 * Response (200 OK):
 * {
 *   "id": "uuid",
 *   "slug": "my-link",
 *   "short_url": "https://yoursite.com/my-link",
 *   "original_url": "https://example.com/very/long/url",
 *   "created_at": "2024-01-15T10:30:00Z",
 *   "clicks": 0
 * }
 */
export async function POST(request: NextRequest) {
  try {
    // Parse request body
    const body: CreateUrlRequest = await request.json();

    // Validate required fields
    if (!body.original_url) {
      return NextResponse.json(
        { error: 'original_url is required' },
        { status: 400 }
      );
    }

    // Validate URL format
    if (!isValidUrl(body.original_url)) {
      return NextResponse.json(
        { error: 'Invalid URL format. Please enter a valid URL starting with http:// or https://' },
        { status: 400 }
      );
    }

    // Determine slug (use custom or generate)
    let slug = body.custom_slug;
    if (slug) {
      // Validate custom slug
      if (!isValidSlug(slug)) {
        return NextResponse.json(
          {
            error: 'Invalid slug format. Slug must be 3-50 characters, alphanumeric and hyphens only',
          },
          { status: 400 }
        );
      }
      // Check if slug already exists
      if (slugExists(slug)) {
        return NextResponse.json(
          {
            error: 'Slug already exists. Please choose a different slug.',
          },
          { status: 409 }
        );
      }
    } else {
      // Generate random slug (keep trying until unique)
      do {
        slug = generateSlug();
      } while (slugExists(slug));
    }

    // Create URL record
    const id = `url_${Math.random().toString(36).substr(2, 9)}`;
    const shortUrl = `${process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000'}/${slug}`;
    const now = new Date().toISOString();

    // Save to storage
    const urlData = {
      id,
      slug,
      original_url: body.original_url,
      short_url: shortUrl,
      created_at: now,
      clicks: 0,
    };

    saveUrl(urlData);

    // Return response
    const response: CreateUrlResponse = {
      id,
      slug,
      short_url: shortUrl,
      original_url: body.original_url,
      created_at: now,
      clicks: 0,
    };

    return NextResponse.json(response, { status: 201 });
  } catch (error) {
    console.error('Error creating short URL:', error);

    if (error instanceof SyntaxError) {
      return NextResponse.json(
        { error: 'Invalid JSON in request body' },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { error: 'Internal server error. Please try again later.' },
      { status: 500 }
    );
  }
}
/**
 * GET /api/v1/urls
 * Get all shortened URLs and basic stats
 */
export async function GET() {
  try {
    const { getAllUrls, getStats } = await import('@/lib/url-storage');
    const urls = getAllUrls();
    const stats = getStats();
    
    return NextResponse.json({
      urls,
      stats
    });
  } catch (error) {
    return NextResponse.json(
      { error: 'Failed to fetch URLs' },
      { status: 500 }
    );
  }
}

/**
 * GET /api/v1/urls
 * List shortened URLs (optional enhancement)
 */
export async function GET(request: NextRequest) {
  try {
    // TODO: Implement when auth is added
    // For now, return a sample list
    return NextResponse.json(
      {
        urls: [],
        message: 'Authentication required to list URLs',
      },
      { status: 401 }
    );
  } catch (error) {
    console.error('Error fetching URLs:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 }
    );
  }
}
