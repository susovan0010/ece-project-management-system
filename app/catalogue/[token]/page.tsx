import { Metadata } from 'next';
import Link from 'next/link';
import { getApprovedCatalogueData } from '@/lib/catalogue';
import { validateCatalogueShareToken } from '@/app/actions/catalogue-share';
import CataloguePrintView from '@/components/catalogue/catalogue-print-view';

export const metadata: Metadata = {
  title: 'Approved Capstone Topic Catalogue | HITK ECE',
  description: 'Read-only approved B.Tech ECE Capstone Project Topic Catalogue.',
};

export const dynamic = 'force-dynamic';

export default async function SharedCatalogueTokenPage({
  params,
}: {
  params: { token: string };
}) {
  const validation = await validateCatalogueShareToken(params.token);

  if (!validation.valid) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-2xl p-8 text-center shadow-sm space-y-4">
          <div className="w-12 h-12 rounded-full bg-rose-50 text-rose-600 flex items-center justify-center mx-auto text-xl font-bold">
            🔒
          </div>
          <h1 className="text-lg font-bold text-slate-900">Share Link Unavailable</h1>
          <p className="text-xs text-slate-600 leading-relaxed">
            This catalogue share link is invalid, expired, or has been revoked by the Project Committee
            Administrator.
          </p>
          <Link
            href="/login"
            className="inline-block px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold"
          >
            Sign In to Portal
          </Link>
        </div>
      </div>
    );
  }

  const data = await getApprovedCatalogueData(validation.sortBy);

  return (
    <CataloguePrintView
      data={data}
      sortBy={validation.sortBy}
      isAuthenticated={false}
    />
  );
}
