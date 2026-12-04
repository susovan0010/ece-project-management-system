import { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { auth } from '@/auth';
import { getApprovedCatalogueData } from '@/lib/catalogue';
import { getCatalogueShareStatusAction } from '@/app/actions/catalogue-share';
import CataloguePrintView from '@/components/catalogue/catalogue-print-view';

export const metadata: Metadata = {
  title: 'Approved Capstone Topic Catalogue | HITK ECE',
  description: 'Official approved B.Tech ECE Capstone Project Topic Catalogue.',
};

export const dynamic = 'force-dynamic';

export default async function AuthenticatedCataloguePage({
  searchParams,
}: {
  searchParams: { sortBy?: string; autoprint?: string };
}) {
  const session = await auth();
  if (!session?.user?.id) {
    redirect('/login?callbackUrl=/catalogue');
  }

  const userRole = (session.user as { role?: string }).role;
  const sortBy = searchParams?.sortBy === 'SUPERVISOR' ? 'SUPERVISOR' : 'TOPIC';
  const autoPrint = searchParams?.autoprint === '1';

  const [data, shareStatus] = await Promise.all([
    getApprovedCatalogueData(sortBy),
    userRole === 'ADMIN' ? getCatalogueShareStatusAction() : Promise.resolve(null),
  ]);

  return (
    <CataloguePrintView
      data={data}
      sortBy={sortBy}
      isAuthenticated={true}
      userRole={userRole}
      shareToken={shareStatus?.active ? shareStatus.token : null}
      autoPrint={autoPrint}
    />
  );
}
