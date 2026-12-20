import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Boxes, LogIn, Moon, ShieldCheck, Sun, LayoutDashboard } from 'lucide-react';
import NewVerifyDocument from '../components/documents/NewVerifyDocument';
import NewBlockchainExplorer from '../components/blockchain/NewBlockchainExplorer';
import { useTheme } from '../components/common/ThemeProvider';
import { useAuth } from '../contexts/AuthContext';

const PublicVerify: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialHash = searchParams.get('hash') || undefined;
  const [tab, setTab] = useState<'verify' | 'explorer'>('verify');
  const { theme, toggleTheme } = useTheme();
  const { user } = useAuth();

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
      {/* Navbar */}
      <nav className="sticky top-0 z-40 border-b border-slate-200 dark:border-slate-800 bg-white/85 dark:bg-slate-950/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 sm:px-6 py-3.5">
          <Link to="/verify" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 text-white shadow-sm">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <span className="text-lg font-extrabold tracking-tight text-slate-900 dark:text-white">
                VerifyChain
              </span>
              <span className="hidden sm:block text-[11px] text-slate-500 -mt-1">
                Public Verification Portal
              </span>
            </div>
          </Link>

          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Toggle theme"
              className="rounded-xl border border-slate-200 dark:border-slate-800 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-900 transition"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            {user ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition"
              >
                <LayoutDashboard className="h-4 w-4" />
                Dashboard
              </Link>
            ) : (
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 transition"
              >
                <LogIn className="h-4 w-4" />
                Sign In to Notarize
              </Link>
            )}
          </div>
        </div>
      </nav>

      {/* Main Content */}
      <main className="mx-auto max-w-5xl px-4 sm:px-6 py-10">
        <div className="mb-8 text-center max-w-2xl mx-auto">
          <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-xs font-semibold text-emerald-700 dark:text-emerald-400 mb-3">
            <ShieldCheck className="h-3.5 w-3.5" />
            Zero-Knowledge · No Account Required
          </div>
          <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-slate-900 dark:text-white">
            Verify Any Document Against the Blockchain
          </h1>
          <p className="mt-3 text-sm sm:text-base text-slate-600 dark:text-slate-400">
            Drop a file to hash it locally in your browser or paste a SHA-256 fingerprint to check
            authenticity, timestamp, and revocation status.
          </p>
        </div>

        {/* Public Tabs */}
        <div className="mb-6 flex justify-center">
          <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => setTab('verify')}
              className={`inline-flex items-center gap-2 rounded-lg px-5 py-2 text-sm font-semibold transition ${
                tab === 'verify'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <ShieldCheck className="h-4 w-4" />
              Verify Document
            </button>
            <button
              type="button"
              onClick={() => setTab('explorer')}
              className={`inline-flex items-center gap-2 rounded-lg px-5 py-2 text-sm font-semibold transition ${
                tab === 'explorer'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              <Boxes className="h-4 w-4" />
              Public Ledger &amp; Tamper Simulator
            </button>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/60 p-5 sm:p-8 shadow-sm">
          {tab === 'verify' ? (
            <NewVerifyDocument initialHash={initialHash} />
          ) : (
            <NewBlockchainExplorer />
          )}
        </div>
      </main>
    </div>
  );
};

export default PublicVerify;
