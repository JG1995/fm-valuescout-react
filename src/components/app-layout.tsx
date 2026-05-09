import { useState } from "react";
import { Outlet } from "react-router";
import Sidebar from "@/components/sidebar";
import { ImportModal } from "@/features/import-csv";

export default function AppLayout() {
  const [importModalOpen, setImportModalOpen] = useState(false);

  return (
    <div className="flex">
      <Sidebar onImportClick={() => setImportModalOpen(true)} />
      <main className="ml-[72px] h-screen w-full overflow-auto">
        <Outlet />
      </main>
      <ImportModal
        onClose={() => setImportModalOpen(false)}
        open={importModalOpen}
      />
    </div>
  );
}
