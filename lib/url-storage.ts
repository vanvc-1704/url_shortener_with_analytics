/**
 * In-memory URL storage
 * Stores shortened URL mappings: slug -> original_url
 * 
 * TODO: Replace with Supabase database when configured
 */

export interface UrlData {
  id: string;
  slug: string;
  original_url: string;
  created_at: string;
  clicks: number;
  last_clicked?: string;
}

// In-memory storage (will reset on server restart)
// In production, replace with Supabase or your database
const urlMapBySlug = new Map<string, UrlData>();
const urlMapById = new Map<string, UrlData>(); // For reverse lookup by ID

/**
 * Save a shortened URL mapping
 */
export function saveUrl(data: UrlData): void {
  urlMapBySlug.set(data.slug, data);
  urlMapById.set(data.id, data);
}

/**
 * Get original URL by slug
 */
export function getUrlBySlug(slug: string): UrlData | null {
  const data = urlMapBySlug.get(slug);
  if (data) {
    // Increment click count
    data.clicks += 1;
    data.last_clicked = new Date().toISOString();
  }
  return data || null;
}

/**
 * Get URL data by ID (for dashboard)
 */
export function getUrlById(id: string): UrlData | null {
  return urlMapById.get(id) || null;
}

/**
 * Get all URLs (for admin/list purposes)
 */
export function getAllUrls(): UrlData[] {
  return Array.from(urlMapBySlug.values());
}

/**
 * Delete a URL mapping by slug
 */
export function deleteUrl(slug: string): boolean {
  const data = urlMapBySlug.get(slug);
  if (data) {
    urlMapById.delete(data.id);
  }
  return urlMapBySlug.delete(slug);
}

/**
 * Delete a URL mapping by ID
 */
export function deleteUrlById(id: string): boolean {
  const data = urlMapById.get(id);
  if (data) {
    urlMapBySlug.delete(data.slug);
  }
  return urlMapById.delete(id);
}

/**
 * Check if slug exists
 */
export function slugExists(slug: string): boolean {
  return urlMapBySlug.has(slug);
}

/**
 * Clear all URLs (for testing)
 */
export function clearAll(): void {
  urlMapBySlug.clear();
  urlMapById.clear();
}

/**
 * Get storage stats
 */
export function getStats() {
  return {
    total_urls: urlMapBySlug.size,
    total_clicks: Array.from(urlMapBySlug.values()).reduce((sum, url) => sum + url.clicks, 0),
    urls: Array.from(urlMapBySlug.values()),
  };
}
