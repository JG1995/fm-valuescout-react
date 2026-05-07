import { Outlet } from "react-router";
import Sidebar from "@/components/sidebar";

export default function AppLayout() {
  return (
    <div className="flex">
      <Sidebar />
      <main className="ml-[72px] h-screen w-full overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}
