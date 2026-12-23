import { AdminDataView } from '@/components/AdminDataView';

export default function AdminProductsPage() {
  return (
    <AdminDataView
      section="products"
      title="All Platform Products"
      subtitle="Inspect product listings, pricing, stock, and status across all stores."
    />
  );
}

