import { Database, Download, ExternalLink, Palette, Scale } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { useUiStore } from "@/stores/ui-store";
import { StyledSelect } from "@/components/ui/styled-select";
import { RemovalDialog } from "@/components/RemovalDialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuth } from "@/context/AuthContext";
import { deleteAccount, fetchTransactions } from "@/lib/api";

function escapeCsvCell(value: unknown): string {
  const text = String(value ?? "");
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function buildTransactionCsv(
  transactions: Awaited<ReturnType<typeof fetchTransactions>>,
): string {
  const rows = transactions.map((transaction) => [
    transaction.dateoftrans,
    transaction.description,
    transaction.type,
    transaction.category ?? "",
    transaction.wallet_type,
    Number(transaction.amount).toFixed(2),
  ]);

  return [
    ["Date", "Description", "Type", "Category", "Wallet", "Amount"],
    ...rows,
  ]
    .map((row) => row.map(escapeCsvCell).join(","))
    .join("\r\n");
}

const Settings = () => {
  const theme = useUiStore((s) => s.theme);
  const setTheme = useUiStore((s) => s.setTheme);
  const highContrast = useUiStore((s) => s.highContrast);
  const setHighContrast = useUiStore((s) => s.setHighContrast);
  const showCurrencySymbol = useUiStore((s) => s.showCurrencySymbol);
  const setShowCurrencySymbol = useUiStore((s) => s.setShowCurrencySymbol);
  const { user, logout } = useAuth();
  const [language, setLanguage] = useState("English");
  const [isExporting, setIsExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState("");
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deleteConfirmation, setDeleteConfirmation] = useState("");
  const [deleteError, setDeleteError] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);

  async function handleExport() {
    setIsExporting(true);
    setExportStatus("");
    try {
      const transactions = await fetchTransactions();
      const csv = `\uFEFF${buildTransactionCsv(transactions)}`;
      const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `centra-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setExportStatus(
        transactions.length
          ? `Exported ${transactions.length} transaction${transactions.length === 1 ? "" : "s"}.`
          : "Exported an empty transaction file.",
      );
    } catch (error) {
      setExportStatus(error instanceof Error ? error.message : "Unable to export transactions.");
    } finally {
      setIsExporting(false);
    }
  }

  async function handleDeleteAccount() {
    if (!user || deleteConfirmation.trim() !== "DELETE") return;
    setIsDeleting(true);
    setDeleteError("");
    try {
      await deleteAccount(user.acc_id);
      await logout();
      window.location.assign("/");
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : "Unable to delete the account.");
      setIsDeleting(false);
    }
  }

  return (
    <div className="mx-auto w-full max-w-[720px] cursor-default select-none animate-fade-in">
      <header className="mb-5">
        <h2 className="font-h1 text-h1 text-on-surface">Settings</h2>
        <p className="mt-1 hidden text-sm text-on-surface-variant sm:block">
          Manage your account preferences and system configurations.
        </p>
      </header>

      {/* Appearance Section */}
      <section className="mb-5">
        <div className="mb-2 flex items-center gap-2">
          <Palette aria-hidden size={18} className="text-secondary" />
          <h3 className="font-label-caps text-label-caps text-outline uppercase tracking-widest">
            Appearance
          </h3>
        </div>
        <div className="bg-surface-container-lowest border border-outline-variant/70 rounded-xl overflow-hidden divide-y divide-outline-variant/30">
          {/* Dark Mode Row */}
          <div className="flex items-center justify-between gap-3 px-3 py-2.5 transition-colors sm:px-4 hover:bg-surface-container-low">
            <label htmlFor="settings-dark-mode" className="min-w-0 flex-1 cursor-pointer">
              <span className="block text-sm font-semibold text-on-surface">
                Dark Mode
              </span>
              <span className="block text-xs leading-4 text-on-surface-variant">
                Use a dark background.
              </span>
            </label>
            <label className="relative inline-flex shrink-0 items-center cursor-pointer before:absolute before:-inset-y-3 before:-inset-x-1 hover:scale-105 transition-transform">
              <input
                id="settings-dark-mode"
                className="sr-only peer"
                type="checkbox"
                aria-label="Dark Mode"
                checked={theme === "dark"}
                onChange={(e) => setTheme(e.target.checked ? "dark" : "light")}
              />
              <div className="h-5 w-10 rounded-full bg-surface-container-high peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-focus-visible:ring-offset-2 peer peer-checked:after:translate-x-5 peer-checked:after:border-on-primary after:absolute after:left-[2px] after:top-[2px] after:h-4 after:w-4 after:rounded-full after:border after:border-outline-variant after:bg-surface-container-lowest after:content-[''] after:transition-all peer-checked:bg-primary"></div>
            </label>
          </div>

          {/* Contrast Row */}
          <div className="flex items-center justify-between gap-3 px-3 py-2.5 transition-colors sm:px-4 hover:bg-surface-container-low">
            <label htmlFor="settings-contrast" className="min-w-0 flex-1 cursor-pointer">
              <span className="block text-sm font-semibold text-on-surface">
                Contrast Adjustment
              </span>
              <span className="block text-xs leading-4 text-on-surface-variant">
                Increase text and border contrast.
              </span>
            </label>
            <button
              id="settings-contrast"
              type="button"
              aria-pressed={highContrast}
              onClick={() => setHighContrast(!highContrast)}
              className="shrink-0 rounded-lg border border-outline-variant bg-surface-container-high px-3 py-1.5 text-xs font-semibold pointer-coarse:min-h-11 text-primary transition-colors hover:bg-surface-dim hover:text-primary-container active:scale-[0.98]"
            >
              {highContrast ? "High Contrast" : "Normal Contrast"}
            </button>
          </div>

          {/* Language Row */}
          <div className="flex items-center justify-between gap-3 px-3 py-2.5 transition-colors sm:px-4 hover:bg-surface-container-low">
            <label htmlFor="settings-language" className="min-w-0 flex-1 cursor-pointer">
              <span className="block text-sm font-semibold text-on-surface">Language</span>
              <span className="block text-xs leading-4 text-on-surface-variant">
                Choose a display language.
              </span>
            </label>
            <div className="w-[120px] shrink-0 sm:w-[148px]">
              <StyledSelect
                id="settings-language"
                value={language}
                onChange={setLanguage}
                options={[
                  { value: "English", label: "English" },
                  { value: "Filipino", label: "Filipino" },
                  { value: "Spanish", label: "Spanish" },
                ]}
                className="rounded-xl bg-surface-container-lowest text-on-surface"
                aria-label="Language"
              />
            </div>
          </div>

          {/* Currency Display Row */}
          <div className="flex items-center justify-between gap-3 px-3 py-2.5 transition-colors sm:px-4 hover:bg-surface-container-low">
            <label htmlFor="settings-currency-display" className="min-w-0 flex-1 cursor-pointer">
              <span className="block text-sm font-semibold text-on-surface">
                Currency Display
              </span>
              <span className="block text-xs leading-4 text-on-surface-variant">
                Show or hide the Pesos symbol (₱) in amounts.
              </span>
            </label>
            <label className="relative inline-flex shrink-0 items-center cursor-pointer before:absolute before:-inset-y-3 before:-inset-x-1 hover:scale-105 transition-transform">
              <input
                id="settings-currency-display"
                checked={showCurrencySymbol}
                onChange={(event) => setShowCurrencySymbol(event.target.checked)}
                className="sr-only peer"
                type="checkbox"
                aria-label="Currency Display"
              />
              <div className="h-5 w-10 rounded-full bg-surface-container-high peer-focus-visible:ring-2 peer-focus-visible:ring-primary peer-focus-visible:ring-offset-2 peer peer-checked:after:translate-x-5 peer-checked:after:border-on-primary after:absolute after:left-[2px] after:top-[2px] after:h-4 after:w-4 after:rounded-full after:border after:border-outline-variant after:bg-surface-container-lowest after:content-[''] after:transition-all peer-checked:bg-primary"></div>
            </label>
          </div>
        </div>
      </section>

      {/* Data Management Section */}
      <section className="mb-5">
        <div className="mb-2 flex items-center gap-2">
          <Database aria-hidden size={18} className="text-secondary" />
          <h3 className="font-label-caps text-label-caps text-outline uppercase tracking-widest">
            Data Management
          </h3>
        </div>
        <div className="bg-surface-container-lowest border border-outline-variant/70 rounded-xl overflow-hidden">
          <div className="flex items-center justify-between gap-3 px-3 py-2.5 transition-colors sm:px-4 hover:bg-surface-container-low">
            <div className="min-w-0">
              <p className="text-sm font-semibold text-on-surface">
                Export Data
              </p>
              <p className="text-xs leading-4 text-on-surface-variant">
                Save transactions as a CSV file.
              </p>
            </div>
            <button
              type="button"
              onClick={handleExport}
              disabled={isExporting}
              className="flex shrink-0 items-center gap-2 rounded-lg bg-secondary px-3 py-1.5 text-xs font-semibold pointer-coarse:min-h-11 text-on-secondary dark:text-white shadow-sm transition-colors hover:bg-primary hover:text-on-primary active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60"
            >
              <Download aria-hidden size={16} />
              {isExporting ? "Preparing..." : "Download CSV"}
            </button>
          </div>
          {exportStatus ? (
            <p role="status" className="border-t border-outline-variant/30 px-4 py-3 text-xs text-on-surface-variant">
              {exportStatus}
            </p>
          ) : null}
        </div>
      </section>

      <section className="mb-5 rounded-xl border border-outline-variant/70 bg-surface-container-lowest px-3 py-3 sm:px-4">
        <a
          href="https://github.com/0xreveriii/centra-budget-manager/issues/new?body=Steps%20to%20reproduce%3A%0A%0AExpected%20result%3A%0A%0AActual%20result%3A%0A%0ADevice%20and%20browser%3A%0A"
          target="_blank"
          rel="noopener noreferrer"
          aria-describedby="bug-report-privacy"
          className="inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-bold text-primary hover:underline"
        >
          Report a bug on GitHub
          <ExternalLink aria-hidden size={16} />
        </a>
        <p id="bug-report-privacy" className="text-xs leading-5 text-on-surface-variant">
          Reports are public. Leave out names, account details, balances and screenshots of your finances.
        </p>
      </section>

      {/* Legal Section */}
      <section className="mb-5">
        <div className="mb-2 flex items-center gap-2">
          <Scale aria-hidden size={18} className="text-secondary" />
          <h3 className="font-label-caps text-label-caps text-outline uppercase tracking-widest">
            Legal
          </h3>
        </div>
        <div className="bg-surface-container-lowest border border-outline-variant/70 rounded-xl overflow-hidden divide-y divide-outline-variant/30">
          <Link to="/privacy" target="_blank" rel="noopener noreferrer" className="group flex cursor-pointer items-center justify-between gap-3 px-3 py-2.5 transition-colors sm:px-4 hover:bg-surface-container-low focus-visible:outline-offset-[-2px]">
            <p className="text-sm font-semibold text-on-surface">
              Privacy Policy
            </p>
            <span className="flex items-center gap-1 text-xs font-bold text-primary hover:text-primary-container">
              View Policy
              <ExternalLink aria-hidden size={16} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
            </span>
          </Link>
          <Link to="/terms" target="_blank" rel="noopener noreferrer" className="group flex cursor-pointer items-center justify-between gap-3 px-3 py-2.5 transition-colors sm:px-4 hover:bg-surface-container-low focus-visible:outline-offset-[-2px]">
            <p className="text-sm font-semibold text-on-surface">
              Terms of Use
            </p>
            <span className="flex items-center gap-1 text-xs font-bold text-primary hover:text-primary-container">
              View Terms
              <ExternalLink aria-hidden size={16} className="group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
            </span>
          </Link>
        </div>
      </section>

      {/* Danger Zone Section */}
      <section className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-outline-variant pt-4">
        <div className="min-w-44 flex-1">
          <h3 className="text-sm font-semibold text-on-surface">Delete Centra data</h3>
          <p className="mt-1 text-xs leading-4 text-on-surface-variant">Permanently erase your profile and financial history.</p>
        </div>
        <button
          type="button"
          onClick={() => setDeleteOpen(true)}
          className="min-h-9 shrink-0 rounded-xl border border-red-600/25 px-3 text-[13px] font-semibold text-red-700 hover:bg-red-500/5 pointer-coarse:min-h-11 dark:text-red-300"
        >
          Delete data
        </button>
      </section>

      <RemovalDialog
        open={deleteOpen}
        title="Delete your Centra data?"
        description="This permanently removes your profile, wallets, transactions, budgets, bills, goals and chats. You can’t undo this."
        pending={isDeleting}
        disabled={deleteConfirmation.trim() !== "DELETE"}
        action="Delete data"
        error={deleteError}
        onConfirm={handleDeleteAccount}
        onCancel={() => {
          setDeleteOpen(false);
          setDeleteConfirmation("");
          setDeleteError("");
        }}
      >
        <p className="text-xs leading-relaxed text-on-surface-variant">
          Your sign-in account may remain. Signing in again may create an empty Centra profile.
        </p>
        <div className="space-y-2">
          <Label htmlFor="delete-account-confirmation">Type DELETE to confirm</Label>
          <Input
            className="cursor-text select-text"
            id="delete-account-confirmation"
            value={deleteConfirmation}
            onChange={event => setDeleteConfirmation(event.target.value)}
            autoComplete="off"
            spellCheck={false}
            disabled={isDeleting}
            aria-invalid={Boolean(deleteError)}
          />
        </div>
      </RemovalDialog>
    </div>
  );
};

export default Settings;
