import { AdminDataView } from '@/components/AdminDataView';

export default function AdminSettingsPage() {
  return (
    <AdminDataView
      section="settings"
      title="Platform Settings"
      subtitle="Inspect advance-payment, reservation expiry, and payment gateway configuration."
    />
  );
}

