import { PanelSuperadmin } from "@/components/superadmin/PanelSuperadmin";

export default function SuperadminPage() {
  return (
    <div className="min-h-screen bg-app-bg py-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <PanelSuperadmin />
      </div>
    </div>
  );
}
