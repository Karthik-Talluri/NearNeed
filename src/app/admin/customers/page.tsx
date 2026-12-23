import { AdminDataView } from '@/components/AdminDataView';

export default function AdminCustomersPage() {
  return (
    <AdminDataView
      section="customers"
      title="Customer Accounts"
      subtitle="View all registered customer accounts and their order/reservation activity."
    />
  );
}

