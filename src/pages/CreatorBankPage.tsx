import React, { useState } from 'react';
import { Award, Coins, Landmark } from 'lucide-react';
import { BankLedgerEntry } from '../types';
import { storageService } from '../services/storageService';
import { formatDateLabel } from '../utils/formatters';

const DEMO_CHALLENGES = [
  { id: 'ch-1', title: 'DEMO Challenge: Connect a Facebook Page', status: 'Sample' },
  { id: 'ch-2', title: 'DEMO Challenge: Save a local post draft', status: 'Sample' },
];

export default function CreatorBankPage() {
  const [entries, setEntries] = useState<BankLedgerEntry[]>(() =>
    storageService.getLedgerEntries()
  );
  const [label, setLabel] = useState('');
  const [coins, setCoins] = useState('0');

  const handleAddDemoEntry = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseFloat(coins);
    const safeAmount = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;

    const newEntry: BankLedgerEntry = {
      id: `demo-entry-${Date.now()}`,
      title: `${label.trim() || 'DEMO Reward Note'} (DEMO)`,
      source: 'Local Note',
      amount: safeAmount,
      type: 'credit',
      isDemo: true,
      date: formatDateLabel(),
    };

    const updated = [newEntry, ...entries];
    setEntries(updated);
    storageService.saveLedgerEntries(updated);
    setLabel('');
    setCoins('0');
  };

  return (
    <div className="p-4 pt-safe space-y-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Landmark className="w-5 h-5 text-emerald-600" />
          <h1 className="text-xl font-bold">Creator Bank</h1>
        </div>
        <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
          DEMO ONLY
        </span>
      </div>

      <div className="p-3.5 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 text-xs text-amber-900 dark:text-amber-200">
        DEMO only: no real coins, monetary earnings, bank withdrawals, or payouts exist in this app.
      </div>

      <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-rose-100 dark:border-zinc-800 flex items-center justify-between">
        <div>
          <p className="text-xs text-slate-500 dark:text-zinc-400">DEMO Reward Dashboard</p>
          <p className="mt-1 text-lg font-bold">Local DEMO Log ({entries.length} entries)</p>
        </div>
        <Coins className="w-6 h-6 text-amber-500" />
      </div>

      <div className="space-y-2">
        <div className="flex items-center gap-1.5 text-sm font-bold">
          <Award className="w-4 h-4 text-rose-600" />
          <span>DEMO Challenges</span>
        </div>
        {DEMO_CHALLENGES.map((ch) => (
          <div
            key={ch.id}
            className="flex items-center justify-between p-3 rounded-xl bg-white dark:bg-zinc-900 border border-rose-100 dark:border-zinc-800 text-xs"
          >
            <span>{ch.title}</span>
            <span className="px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-500/20 text-amber-800 dark:text-amber-300 text-[10px] font-bold">
              DEMO
            </span>
          </div>
        ))}
      </div>

      <form
        onSubmit={handleAddDemoEntry}
        className="bg-white dark:bg-zinc-900 border border-rose-100 dark:border-zinc-800 rounded-2xl p-4 space-y-3"
      >
        <h2 className="text-sm font-semibold">Add DEMO History Entry</h2>
        <input
          type="text"
          placeholder="DEMO note title"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          className="w-full rounded-xl border border-rose-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
        />
        <div className="flex gap-2">
          <input
            type="number"
            step="0.01"
            min="0"
            value={coins}
            onChange={(e) => setCoins(e.target.value)}
            className="flex-1 rounded-xl border border-rose-200 dark:border-zinc-700 bg-white dark:bg-zinc-950 px-3 py-2 text-xs"
          />
          <button
            type="submit"
            className="px-4 py-2 rounded-xl bg-slate-800 dark:bg-zinc-700 text-white text-xs font-semibold"
          >
            Save DEMO
          </button>
        </div>
      </form>

      <div className="space-y-2">
        <h2 className="text-sm font-bold">DEMO Transaction &amp; Rewards History</h2>
        {entries.map((entry) => (
          <div
            key={entry.id}
            className="flex items-center justify-between p-3 rounded-xl bg-white dark:bg-zinc-900 border border-rose-100 dark:border-zinc-800 text-xs"
          >
            <div className="min-w-0">
              <p className="font-semibold truncate">{entry.title}</p>
              <p className="text-[11px] text-slate-400">
                {entry.source} • {entry.date}
              </p>
            </div>
            <span className="font-semibold shrink-0">{entry.amount.toFixed(2)} DEMO</span>
          </div>
        ))}
      </div>
    </div>
  );
      }
