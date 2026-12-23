import { AdminDataView } from '@/components/AdminDataView';

export default function AdminOrdersPage() {
  return (
    <AdminDataView
      section="orders"
      title="Platform Orders"
      subtitle="Monitor Buy Now purchases and completed reservation orders across NearNeed."
    />
  );
}

