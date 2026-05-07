import {
  ArrowLeftRight,
  CircleHelp,
  LayoutGrid,
  Search,
  Settings,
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
];

const utilityItems: NavItem[] = [
  { icon: Settings, label: "Settings", href: "/settings" },
  { icon: CircleHelp, label: "Help", href: "/help" },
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
          className="group relative flex w-full items-center"
          onClick={() => navigate(item.href)}
          type="button"
        >
          {isActive && (
            <div className="absolute top-1/2 left-0 h-8 w-[3px] -translate-y-1/2 rounded-r-full bg-[#00FF88]" />
          )}
          <div
            className={`flex h-12 w-full items-center justify-center ${
              isActive
                ? "bg-[radial-gradient(ellipse_at_center,rgba(0,255,136,0.1)_0%,transparent_70%)]"
                : ""
            }`}
          >
            <Icon
              className={`h-5 w-5 transition-colors ${
                isActive
                  ? "text-[#00FF88]"
                  : "text-[#B9CBB9] group-hover:text-white"
              }`}
            />
          </div>
        </button>
      </TooltipTrigger>
      <TooltipContent side="right" sideOffset={8}>
        {item.label}
      </TooltipContent>
    </Tooltip>
  );
}

export default function Sidebar() {
  const location = useLocation();

  const isActive = (href: string) => {
    if (href === "/") {
      return location.pathname === "/";
    }
    return location.pathname.startsWith(href);
  };

  return (
    <aside className="fixed top-0 left-0 z-40 flex h-screen w-[72px] flex-col items-center border-[#242928] border-r bg-black">
      <div className="flex flex-col items-center pt-6">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#007139]">
          <span className="font-bold text-[#00FF88] text-sm">FM</span>
        </div>
        <span className="mt-1.5 font-medium text-[#849585] text-[10px] tracking-wide">
          v1.0
        </span>
      </div>

      <nav className="mt-12 flex flex-1 flex-col items-center gap-y-8">
        {navItems.map((item) => (
          <NavItemButton
            isActive={isActive(item.href)}
            item={item}
            key={item.href}
          />
        ))}
      </nav>

      <div className="flex flex-col items-center gap-y-8 pb-6">
        {utilityItems.map((item) => (
          <NavItemButton
            isActive={isActive(item.href)}
            item={item}
            key={item.href}
          />
        ))}
      </div>
    </aside>
  );
}
