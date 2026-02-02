import { NextRequest, NextResponse } from 'next/server';
import { getUrlBySlug } from '@/lib/url-storage';

/**
 * GET /[slug]
 * Redirect from short URL to original URL
 * 
 * Example:
 *   GET http://localhost:3000/abc123
 *   -> Redirects to original URL with HTTP 301 Moved Permanently
 */
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ slug: string }> }
) {
  const { slug } = await params;

  if (!slug || typeof slug !== 'string') {
    return NextResponse.json(
      { error: 'Invalid slug' },
      { status: 400 }
    );
  }

  // Get the original URL from storage
  const urlData = getUrlBySlug(slug);

  if (!urlData) {
    return NextResponse.json(
      {
        error: `Short URL not found: /${slug}`,
        message: 'This link may have expired or been deleted.',
      },
      { status: 404 }
    );
  }

  // Redirect to original URL with HTTP 301 (permanent redirect)
  return NextResponse.redirect(urlData.original_url, {
    status: 301,
  });
}
