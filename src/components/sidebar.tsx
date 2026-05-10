import {
  ArrowLeftRight,
  LayoutGrid,
  Search,
  Sigma,
  SlidersHorizontal,
  Upload,
  Users,
} from "lucide-react";
import type { FC } from "react";
import { useLocation, useNavigate } from "react-router";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";

function TacticsIcon({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.5"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
    >
      <title>Tactics</title>
      <rect height="18" rx="1" width="20" x="2" y="3" />
      <line x1="2" x2="22" y1="12" y2="12" />
      <circle cx="12" cy="12" r="2.5" />
      <rect height="11" rx="0.5" width="3" x="2" y="6.5" />
      <rect height="11" rx="0.5" width="3" x="19" y="6.5" />
      <path d="M21 3v2l1-1" />
    </svg>
  );
}

interface NavItem {
  href: string;
  icon: FC<{ className?: string }>;
  label: string;
}

const navItems: NavItem[] = [
  { icon: LayoutGrid, label: "Dashboard", href: "/" },
  { icon: Search, label: "Search", href: "/search" },
  { icon: Users, label: "Squad", href: "/squad" },
  { icon: TacticsIcon, label: "Tactics", href: "/tactics" },
  { icon: ArrowLeftRight, label: "Transfers", href: "/transfers" },
  { icon: SlidersHorizontal, label: "Archetypes", href: "/archetypes" },
  { icon: Sigma, label: "Custom Metrics", href: "/custom-metrics" },
];

function NavItemButton({
  item,
  isActive,
}: {
  item: NavItem;
  isActive: boolean;
}) {
  const navigate = useNavigate();
  const Icon = item.icon;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          aria-label={item.label}
          className="group relative flex w-full justify-center py-4 transition-all duration-200"
          onClick={() => navigate(item.href)}
          type="button"
        >
          {isActive && (
            <>
              <div className="absolute top-0 bottom-0 left-0 w-[3px] bg-[#00FF88] shadow-[0_0_10px_#00FF88]" />
              <div className="pointer-events-none absolute inset-0 bg-[#00FF88]/10" />
            </>
          )}
          {!isActive && (
            <>
              <div className="absolute top-0 bottom-0 left-0 w-[2px] bg-[#00FF88]/40 opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
              <div className="pointer-events-none absolute inset-0 bg-[#00FF88]/5 opacity-0 transition-opacity duration-200 group-hover:opacity-100" />
            </>
          )}
          <Icon
            className={`h-5 w-5 transition-colors duration-200 ${
              isActive
                ? "text-[#00FF88]"
                : "text-[#B9CBB9] group-hover:text-[#00FF88]"
            }`}
          />
        </button>
      </TooltipTrigger>
      <TooltipContent side="right" sideOffset={8}>
        {item.label}
      </TooltipContent>
    </Tooltip>
  );
}

export default function Sidebar({
  onImportClick,
}: {
  onImportClick?: () => void;
}) {
  const location = useLocation();

  const isActive = (href: string) => {
    if (href === "/") {
      return location.pathname === "/";
    }
    return location.pathname.startsWith(href);
  };

  return (
    <aside className="fixed top-0 left-0 z-40 flex h-screen w-[72px] flex-col border-[#242928] border-r bg-[#0B0E0D] pt-6 pb-4">
      <div className="flex w-full flex-col items-center gap-6">
        <div className="flex flex-col items-center gap-2">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#007139]">
            <span className="font-bold text-[#00FF88] text-sm">FM</span>
          </div>
          <span className="font-medium text-[#849585] text-[10px] tracking-wide">
            v0.1
          </span>
        </div>

        <nav className="flex w-full flex-col items-center">
          {navItems.map((item) => (
            <NavItemButton
              isActive={isActive(item.href)}
              item={item}
              key={item.href}
            />
          ))}
        </nav>
      </div>

      <div className="mt-auto flex flex-col items-center">
        <Tooltip>
          <TooltipTrigger asChild>
            <button
              className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#00FF88] transition-opacity hover:opacity-90"
              onClick={onImportClick}
              type="button"
            >
              <Upload className="h-5 w-5 text-black" />
            </button>
          </TooltipTrigger>
          <TooltipContent side="right" sideOffset={8}>
            Import CSV
          </TooltipContent>
        </Tooltip>
      </div>
    </aside>
  );
}
