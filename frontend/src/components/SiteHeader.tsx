import { ArrowLeft, Contrast } from "lucide-react";
import { Link } from "react-router-dom";
import { CentraBrand } from "@/components/CentraBrand";
import { useUiStore } from "@/stores/ui-store";

export default function SiteHeader() {
  const theme = useUiStore((state) => state.theme);
  const setTheme = useUiStore((state) => state.setTheme);

  const toggleTheme = () => setTheme(theme === "light" ? "dark" : "light");

  return (
    <header className="relative z-50 h-[68px]" aria-label="Auth navigation">
      <div className="mx-auto grid h-[60px] w-full grid-cols-[minmax(0,1fr)_auto] items-center border border-transparent px-3 sm:h-[68px] sm:px-8 md:grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] lg:px-12">
        <Link
          to="/"
          aria-label="Centra home"
          className="flex h-11 w-[140px] items-center justify-self-start overflow-hidden rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 sm:w-[184px]"
        >
          <CentraBrand className="shrink-0 brightness-0 dark:brightness-100" />
        </Link>

        <nav
          aria-label="Auth navigation"
          className="hidden items-center justify-self-center gap-7 text-sm font-semibold text-slate-600 md:flex"
        >
          <Link to="/" className="transition-colors duration-200 hover:text-primary focus-visible:text-primary focus-visible:outline-none">Home</Link>
          <Link to="/privacy" target="_blank" rel="noopener noreferrer" className="transition-colors duration-200 hover:text-primary focus-visible:text-primary focus-visible:outline-none">Privacy</Link>
          <Link to="/terms" target="_blank" rel="noopener noreferrer" className="transition-colors duration-200 hover:text-primary focus-visible:text-primary focus-visible:outline-none">Terms</Link>
        </nav>

        <div className="flex items-center justify-self-end gap-2">
          <button
            type="button"
            aria-label={theme === "light" ? "Switch to dark mode" : "Switch to light mode"}
            onClick={toggleTheme}
            className="inline-flex h-9 w-9 items-center justify-center rounded-md text-slate-600 transition-colors hover:bg-[#edf7f2] hover:text-primary active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 motion-reduce:transition-none motion-reduce:active:scale-100 dark:hover:bg-[#242424]"
          >
            <Contrast className="h-[17px] w-[17px]" aria-hidden="true" />
          </button>
          <span className="h-5 w-px bg-slate-300/80" aria-hidden="true" />
          <Link
            to="/"
            className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-slate-600 transition-[background-color,color,opacity,transform] duration-200 hover:bg-[#edf7f2] hover:text-primary hover:opacity-90 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30 motion-reduce:transition-none motion-reduce:active:scale-100 dark:hover:bg-[#242424]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to home
          </Link>
        </div>
      </div>
    </header>
  );
}
