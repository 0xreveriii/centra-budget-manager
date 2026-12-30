import React from "react";
import Sidebar from "./Sidebar";
import { useUiStore } from "@/stores/ui-store";
import { AddTransactionModal } from "./AddTransactionModal";
import { TransferFundsModal } from "./TransferFundsModal";
import { Plus, X } from "lucide-react";
import { BudgetRealtimeSync } from "./BudgetRealtimeSync";

interface LayoutProps {
  children: React.ReactNode;
}

const Layout: React.FC<LayoutProps> = ({ children }) => {

  const isFabOpen = useUiStore((s) => s.fabOpen);
  const isSidebarCollapsed = useUiStore((s) => s.sidebarCollapsed);
  const setMobileSidebarOpen = useUiStore((s) => s.setMobileSidebarOpen);
  const setFabOpen = useUiStore((s) => s.setFabOpen);
  const openFabAction = useUiStore((s) => s.openEntry);

  return (
    <div className={`app-shell min-h-screen w-full bg-background transition-all duration-300 ease-[cubic-bezier(0.2,0,0,1)] ${isSidebarCollapsed ? "md:pl-[56px]" : "md:pl-[244px]"}`}>
      <Sidebar />
      <div className="min-h-screen flex flex-col bg-background">
        {/* Mobile Header */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-outline-variant bg-surface-container-lowest px-3 py-1.5 md:hidden">
          <button 
            aria-label="Open navigation" onClick={() => { setFabOpen(false); setMobileSidebarOpen(true); }}
            className="size-11 text-on-surface-variant hover:bg-surface-container-high rounded-full flex items-center justify-center cursor-pointer"
          >
            <span className="material-symbols-outlined">menu</span>
          </button>
          <h1 className="font-bold text-primary text-lg" style={{ fontFamily: "Inter, sans-serif", letterSpacing: "-0.3px" }}>
            centra
          </h1>
          <div className="w-11"></div> {/* Spacer for center alignment */}
        </header>
        
        <main className="min-w-0 flex-1 pt-4 pb-8 px-4 md:pb-24 md:pt-6 md:px-6 lg:px-7 max-w-[1400px] w-full mx-auto">
          <BudgetRealtimeSync />
          {children}
        </main>
      </div>

      {isFabOpen && <button aria-label="Dismiss quick actions" onClick={() => setFabOpen(false)} className="fixed inset-0 z-30 bg-slate-900/15" />}
      <div className="fixed top-1.5 right-3 z-40 md:top-auto md:right-4 md:bottom-5" onKeyDown={event => { if (event.key === "Escape") setFabOpen(false); }}>
        <div
          className={`absolute top-full right-0 mt-3 flex origin-top flex-col gap-2 transition-all duration-200 md:top-auto md:bottom-full md:mt-0 md:mb-3 md:origin-bottom ${isFabOpen ? "opacity-100 translate-y-0 scale-100 visible" : "opacity-0 translate-y-4 scale-90 invisible"}`}
          aria-hidden={!isFabOpen}
        >
          <button
            type="button"
            data-custom-interaction
            aria-label="Add expense"
            onClick={() => openFabAction("Expense")}
            className="group flex min-h-11 w-44 items-center justify-between gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-2 text-left opacity-100 shadow-[0_10px_24px_rgba(15,23,42,0.1)] transition-[background-color,border-color,transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-outline hover:bg-surface-container-low hover:shadow-[0_14px_28px_rgba(15,23,42,0.14)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500/30 active:translate-y-0"
          >
            <span className="text-sm font-extrabold text-on-surface">Add expenses</span>
            <span className="material-symbols-outlined shrink-0 text-[23px] text-rose-600 transition-transform duration-200 group-hover:scale-110" aria-hidden="true">receipt_long</span>
          </button>
          <button
            type="button"
            data-custom-interaction
            aria-label="Add income"
            onClick={() => openFabAction("Income")}
            className="group flex min-h-11 w-44 items-center justify-between gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-2 text-left opacity-100 shadow-[0_10px_24px_rgba(15,23,42,0.1)] transition-[background-color,border-color,transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-outline hover:bg-surface-container-low hover:shadow-[0_14px_28px_rgba(15,23,42,0.14)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/30 active:translate-y-0"
          >
            <span className="text-sm font-extrabold text-on-surface">Add income</span>
            <span className="material-symbols-outlined shrink-0 text-[23px] text-emerald-600 transition-transform duration-200 group-hover:scale-110" aria-hidden="true">payments</span>
          </button>
          <button
            type="button"
            data-custom-interaction
            aria-label="Add transfer"
            onClick={() => openFabAction("Transfer")}
            className="group flex min-h-11 w-44 items-center justify-between gap-3 rounded-xl border border-outline-variant bg-surface-container-lowest px-3 py-2 text-left opacity-100 shadow-[0_10px_24px_rgba(15,23,42,0.1)] transition-[background-color,border-color,transform,box-shadow] duration-200 hover:-translate-y-0.5 hover:border-outline hover:bg-surface-container-low hover:shadow-[0_14px_28px_rgba(15,23,42,0.14)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500/30 active:translate-y-0"
          >
            <span className="text-sm font-extrabold text-on-surface">Add transfer</span>
            <span className="material-symbols-outlined shrink-0 text-[23px] text-blue-600 transition-transform duration-200 group-hover:scale-110" aria-hidden="true">currency_exchange</span>
          </button>
        </div>

        {/* Main FAB Button */}
        <button
          onClick={() => setFabOpen(!isFabOpen)}
          aria-label={isFabOpen ? "Close quick actions" : "Open quick actions"}
          aria-expanded={isFabOpen}
          data-custom-interaction
          className={`group flex size-11 cursor-pointer items-center justify-center rounded-xl bg-transparent text-primary md:size-12 md:rounded-2xl md:bg-[#003527] md:text-white md:shadow-xl transition-all duration-300 hover:scale-105 active:scale-95 ${isFabOpen ? "ring-4 ring-primary/20" : ""}`}
        >
          {isFabOpen ? (
            <X className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
          ) : (
            <Plus className="h-6 w-6" strokeWidth={2} aria-hidden="true" />
          )}
        </button>
      </div>

      <AddTransactionModal />
      <TransferFundsModal />
    </div>
  );
};

export default Layout;
