/**
 * Analytics Dashboard Page - Server Component
 * Handles routing params and renders the client dashboard
 */

import { ArrowLeft } from 'lucide-react';
import Link from 'next/link';
import { Suspense } from 'react';
import DashboardClient from '@/components/analytics/dashboard-client';

interface DashboardPageProps {
  params: Promise<{
    id: string;
  }>;
}

export const revalidate = 60; // ISR: Revalidate every 60 seconds

export default async function DashboardPage({ params }: DashboardPageProps) {
  const resolvedParams = await params;

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-4 md:p-8">
      {/* Header */}
      <div className="mb-8">
        <div className="max-w-6xl mx-auto">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-blue-600 hover:text-blue-700 mb-4"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to Home
          </Link>

          <h1 className="text-3xl md:text-4xl font-bold text-slate-900 mb-2">
            📊 Analytics Dashboard
          </h1>
          <p className="text-slate-600 mt-2">
            View detailed statistics for your shortened URL
          </p>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-6xl mx-auto space-y-6">
        <Suspense fallback={<div className="text-center py-8">Loading...</div>}>
          <DashboardClient id={resolvedParams.id} />
        </Suspense>
      </div>
    </div>
  );
}
