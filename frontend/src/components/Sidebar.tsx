import { usePrefetchGoals } from "@/hooks/use-budget-data";
import { CalendarDays, ChevronUp, LayoutDashboard, LogOut, Menu, PanelLeftClose, ReceiptText, Settings, Sparkles, Target, Wallet, X, type LucideIcon } from "lucide-react";
import { useRef, useState } from "react";
import { CentraMark } from "./CentraBrand";
import { NavLink } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { useUiStore } from "@/stores/ui-store";

interface NavItem {
  to: string;
  icon: LucideIcon;
  label: string;
}

const NAV_ITEMS: NavItem[] = [
  { to: "/dashboard", icon: LayoutDashboard, label: "Dashboard" },
  { to: "/transactions", icon: ReceiptText, label: "Transactions" },
  { to: "/wallets", icon: Wallet, label: "Wallets" },
  { to: "/planner", icon: CalendarDays, label: "Planner" },
  { to: "/goals", icon: Target, label: "Goals" },
  { to: "/kwarta-ai", icon: Sparkles, label: "Kwarta AI" },
];

const Sidebar = () => {
  const { logout, user } = useAuth();
  const prefetchGoals = usePrefetchGoals();
  const desktopCollapsed = useUiStore((s) => s.sidebarCollapsed);
  const toggleSidebar = useUiStore((s) => s.toggleSidebar);
  const mobileSidebarOpen = useUiStore((s) => s.mobileSidebarOpen);
  const isCollapsed = desktopCollapsed && !mobileSidebarOpen;
  const setMobileSidebarOpen = useUiStore((s) => s.setMobileSidebarOpen);

  const [btnHover, setBtnHover] = useState(false);

  const menu = useRef<HTMLDivElement>(null);
  const name = user?.displayName || user?.username || "Account";
  const initials = name.split(/[ _-]+/).slice(0, 2).map(word => word[0]).join("").toUpperCase();
  const closeAccount = () => {
    menu.current?.hidePopover();
    setMobileSidebarOpen(false);
  };
  // Expand sidebar on clicking empty space when collapsed
  const handleSidebarClick = (e: React.MouseEvent<HTMLElement>) => {
    if (!isCollapsed) return;
    const target = e.target as HTMLElement;
    if (target.closest("button") || target.closest("a") || target.closest(".cursor-pointer")) {
      return;
    }
    toggleSidebar();
  };

  // Nav item class — trims width to icon size in collapsed state to fix right-side spacing
  const navLinkClass = ({ isActive }: { isActive: boolean }) =>
    `relative flex items-center h-11 md:pointer-fine:h-9 rounded-xl cursor-pointer transition-all duration-300 ${
      isCollapsed ? "w-10" : "w-full"
    } ${
      isActive
        ? "bg-[#064e3b] shadow-sm text-white font-semibold dark:bg-emerald-900"
        : "text-on-surface-variant hover:bg-surface-container-high font-medium"
    }`;

  // Opacity transitions are handled inline now

  return (
    <>
      {/* Mobile Backdrop */}
      {mobileSidebarOpen && (
        <div
          className="fixed inset-0 z-[60] bg-slate-900/40 backdrop-blur-sm md:hidden"
          onClick={() => setMobileSidebarOpen(false)}
        />
      )}

      <aside
        onClick={handleSidebarClick}
        className={`
          group/sidebar
          fixed left-0 top-0 h-[100dvh]
          bg-surface-container-lowest border-r border-outline-variant
          flex flex-col z-[70]
          overflow-hidden
          transition-[translate,visibility] duration-200 motion-reduce:transition-none md:transition-[width] md:duration-300 ease-[cubic-bezier(0.2,0,0,1)]
          ${mobileSidebarOpen ? "translate-x-0" : "invisible -translate-x-full md:visible md:translate-x-0"}
          ${isCollapsed ? "w-[280px] md:w-[56px] cursor-col-resize" : "w-[280px] md:w-[244px]"}
        `}
        style={{ fontFamily: "'Inter', sans-serif" }}
      >

        {/* ── HEADER ──────────────────────────────────────────────
            The toggle button ALWAYS occupies px-3 from the left.
            Logo sits to its right and fades when collapsing.
        ──────────────────────────────────────────────────────── */}
        <div className="h-16 flex items-center shrink-0 px-3 relative">
          {/* Logo — The text collapses, but the icon stays visible and becomes the toggle button when collapsed */}
          <button
            onClick={isCollapsed ? toggleSidebar : undefined}
            onMouseEnter={() => setBtnHover(true)}
            onMouseLeave={() => setBtnHover(false)}
            className={`flex items-center gap-1 ${isCollapsed ? "cursor-pointer" : "pointer-events-none"}`}
            disabled={!isCollapsed}
            aria-label={isCollapsed ? "Expand sidebar" : "Centra"}
          >
            <div className="relative flex h-7 w-7 shrink-0 translate-x-1 items-center justify-center overflow-hidden">
              <CentraMark hidden={btnHover} />
              {isCollapsed && btnHover && (
                <Menu aria-hidden size={22} className="absolute text-on-surface-variant" />
              )}
            </div>
            <span
              className={`text-[19px] font-bold whitespace-nowrap text-primary transition-all duration-150 ${
                isCollapsed ? "w-0 opacity-0 overflow-hidden ml-0" : "w-auto opacity-100 ml-2"
              }`}
              style={{ letterSpacing: "-0.3px" }}
            >
              centra
            </span>
          </button>

          {/* Desktop toggle — ml-auto when expanded, hidden when collapsed */}
          {!isCollapsed && (
            <button
              onClick={toggleSidebar}
              aria-label="Collapse sidebar" title="Collapse sidebar"
              className="hidden md:flex w-10 h-10 shrink-0 items-center justify-center rounded-full
                         text-on-surface-variant hover:bg-surface-container-high transition-colors cursor-pointer ml-auto"
            >
              <PanelLeftClose aria-hidden size={22} />
            </button>
          )}

          {/* Mobile close button — aligned on the right */}
          <button
            onClick={() => setMobileSidebarOpen(false)}
            aria-label="Close navigation" className="md:hidden w-10 h-10 shrink-0 flex items-center justify-center rounded-full
                       text-on-surface-variant hover:bg-surface-container-high transition-colors cursor-pointer ml-auto"
          >
            <X aria-hidden size={22} />
          </button>
        </div>

        {/* Divider */}
        <div className="mx-3 mb-1 border-b border-outline-variant/40 shrink-0" />

        {/* ── NAVIGATION ──────────────────────────────────────────
            Each item: [fixed 40px icon zone] [label that fades].
            The aside's overflow:hidden clips the label as it narrows.
        ──────────────────────────────────────────────────────── */}
        <nav className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden px-2 py-3 space-y-1">
          {NAV_ITEMS.map(({ to, icon: Icon, label }) => (
            <NavLink
              key={to}
              to={to}
              onPointerEnter={to === "/goals" ? prefetchGoals : undefined}
              onFocus={to === "/goals" ? prefetchGoals : undefined}
              onPointerDown={to === "/goals" ? prefetchGoals : undefined}
              className={navLinkClass}
              aria-label={label} title={isCollapsed ? label : undefined}
              onClick={() => setMobileSidebarOpen(false)}
            >
              {/* Icon zone — w-10 h-10, always at x=8 (px-2 on nav).
                  Never shifts regardless of sidebar state. */}
              <span className="w-10 h-10 flex items-center justify-center shrink-0">
                <Icon aria-hidden size={19} />
              </span>

              {/* Label — layout collapses to 0 width when sidebar collapses */}
              <span
                className={`ml-1 text-[14px] whitespace-nowrap transition-all duration-150 ${
                  isCollapsed ? "w-0 opacity-0 overflow-hidden ml-0" : "w-auto opacity-100"
                }`}
              >
                {label}
              </span>
            </NavLink>
          ))}
        </nav>

        <div className="shrink-0 border-t border-outline-variant/50 p-2 pb-[max(0.5rem,env(safe-area-inset-bottom))]">
          <button
            type="button" popoverTarget="account-options" aria-label={"Account options for " + name}
            className="flex min-h-12 w-full items-center gap-2 rounded-xl text-left hover:bg-surface-container-high"
          >
            <span className="ml-1 flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">{initials}</span>
            {!isCollapsed && <>
              <span className="min-w-0 flex-1 truncate text-sm font-semibold text-on-surface">{name}</span>
              <ChevronUp size={16} className="mr-2 text-on-surface-variant" aria-hidden />
            </>}
          </button>
          <div
            id="account-options" popover="auto" ref={menu}
            className="fixed inset-auto bottom-[calc(4.5rem+env(safe-area-inset-bottom))] left-2 m-0 w-[min(260px,calc(100vw-1rem))] rounded-2xl border border-outline-variant bg-surface-container-lowest p-1.5 text-sm text-on-surface shadow-xl"
          >
            <div className="mx-2 mb-1 border-b border-outline-variant/60 px-1 py-3 [overflow-wrap:anywhere]">
              <p className="font-semibold">{name}</p>
              <p className="mt-1 text-xs text-on-surface-variant">{user?.email}</p>
            </div>
            <NavLink to="/settings" onClick={closeAccount} className="flex min-h-11 items-center gap-3 rounded-xl px-3 hover:bg-surface-container-high">
              <Settings size={17} aria-hidden /> Settings
            </NavLink>
            <button type="button" onClick={async () => { closeAccount(); await logout(); window.location.href = "/"; }}
              className="flex min-h-11 w-full items-center gap-3 rounded-xl px-3 hover:bg-error/5 hover:text-error">
              <LogOut size={17} aria-hidden /> Sign out
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
