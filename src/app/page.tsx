'use client';

import { useEffect, useState } from 'react';
import { supabase, Account, Signal } from '@/lib/supabase';
import Link from 'next/link';

type AccountWithSignals = Account & { signals: Signal[] };

export default function Home() {
  const [accounts, setAccounts] = useState<AccountWithSignals[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('all');
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [scanning, setScanning] = useState<string | null>(null);

  useEffect(() => {
    loadAccounts();
  }, []);

  async function loadAccounts() {
    setLoading(true);

    const { data: accountsData, error: accountsError } = await supabase
      .from('accounts')
      .select('*')
      .order('name');

    if (accountsError) {
      console.error('Error loading accounts:', accountsError);
      setLoading(false);
      return;
    }

    const { data: signalsData, error: signalsError } = await supabase
      .from('signals')
      .select('*')
      .order('date_found', { ascending: false });

    if (signalsError) {
      console.error('Error loading signals:', signalsError);
    }

    const accountsWithSignals = (accountsData || []).map(account => ({
      ...account,
      signals: (signalsData || []).filter(s => s.account_id === account.id)
    }));

    setAccounts(accountsWithSignals);
    setLoading(false);
  }

  async function scanAccount(accountId: string, accountName: string) {
    setScanning(accountId);
    try {
      const response = await fetch('/api/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountId, accountName })
      });
      const result = await response.json();
      if (response.ok) {
        alert(`Scan complete! Found ${result.found} results, ${result.new} new signals.`);
        loadAccounts();
      } else {
        alert('Scan error: ' + (result.error || 'Unknown error'));
      }
    } catch (error) {
      console.error('Scan error:', error);
      alert('Failed to scan');
    }
    setScanning(null);
  }

  async function togglePause(accountId: string, currentStatus: string) {
    const newStatus = currentStatus === 'paused' ? 'resolved' : 'paused';
    const { error } = await supabase
      .from('accounts')
      .update({ status: newStatus })
      .eq('id', accountId);

    if (!error) {
      setAccounts(accounts.map(a =>
        a.id === accountId ? { ...a, status: newStatus } : a
      ));
    }
  }

  const filteredAccounts = accounts.filter(account => {
    if (filter === 'all') return true;
    if (filter === 'with-signals') return account.signals.length > 0;
    if (filter === 'paused') return account.status === 'paused';
    return account.tier === filter;
  });

  const totalSignals = accounts.reduce((sum, a) => sum + a.signals.length, 0);
  const activeAccounts = accounts.filter(a => a.status !== 'paused').length;

  return (
    <div className="min-h-screen" style={{ background: 'var(--background)' }}>
      {/* Header */}
      <header style={{ background: 'var(--card-bg)', borderBottom: '1px solid var(--card-border)' }}>
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: 'var(--primary)' }}>
                <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
                </svg>
              </div>
              <h1 className="text-xl font-bold text-white">Signal Scanner</h1>
            </div>
            <nav className="flex gap-3">
              <Link
                href="/accounts"
                className="px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                style={{ background: 'var(--primary)', color: 'white' }}
              >
                Manage Accounts
              </Link>
              <Link
                href="/signals"
                className="px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                style={{ background: 'var(--accent)', color: 'white' }}
              >
                Add Signals
              </Link>
              <Link
                href="/keywords"
                className="px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                style={{ background: 'var(--card-border)', color: 'var(--foreground)' }}
              >
                Keywords
              </Link>
              <Link
                href="/settings"
                className="px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                style={{ background: 'var(--card-border)', color: 'var(--foreground)' }}
              >
                Settings
              </Link>
            </nav>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        {/* Stats */}
        <div className="grid grid-cols-5 gap-4 mb-8">
          <div className="p-4 rounded-xl" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
            <div className="text-3xl font-bold" style={{ color: 'var(--primary)' }}>{accounts.length}</div>
            <div style={{ color: 'var(--muted)' }}>Total Accounts</div>
          </div>
          <div className="p-4 rounded-xl" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
            <div className="text-3xl font-bold" style={{ color: 'var(--success)' }}>{activeAccounts}</div>
            <div style={{ color: 'var(--muted)' }}>Active Accounts</div>
          </div>
          <div className="p-4 rounded-xl" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
            <div className="text-3xl font-bold" style={{ color: 'var(--accent)' }}>{totalSignals}</div>
            <div style={{ color: 'var(--muted)' }}>Total Signals</div>
          </div>
          <div className="p-4 rounded-xl" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
            <div className="text-3xl font-bold" style={{ color: 'var(--warning)' }}>
              {accounts.filter(a => a.signals.length > 0).length}
            </div>
            <div style={{ color: 'var(--muted)' }}>With Signals</div>
          </div>
          <div className="p-4 rounded-xl" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
            <div className="text-3xl font-bold" style={{ color: '#a855f7' }}>
              {accounts.filter(a => a.tier === 'tier1').length}
            </div>
            <div style={{ color: 'var(--muted)' }}>Tier 1</div>
          </div>
        </div>

        {/* Filter */}
        <div className="mb-6 flex gap-2">
          {['all', 'with-signals', 'tier1', 'tier2', 'paused'].map(f => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className="px-4 py-2 rounded-lg text-sm font-medium transition-colors"
              style={{
                background: filter === f ? 'var(--primary)' : 'var(--card-bg)',
                color: filter === f ? 'white' : 'var(--foreground)',
                border: `1px solid ${filter === f ? 'var(--primary)' : 'var(--card-border)'}`
              }}
            >
              {f === 'all' ? 'All' :
               f === 'with-signals' ? 'With Signals' :
               f === 'tier1' ? 'Tier 1' :
               f === 'tier2' ? 'Tier 2' : 'Paused'}
            </button>
          ))}
        </div>

        {/* Accounts List */}
        {loading ? (
          <div className="text-center py-12" style={{ color: 'var(--muted)' }}>Loading accounts...</div>
        ) : filteredAccounts.length === 0 ? (
          <div className="text-center py-12">
            <p className="mb-4" style={{ color: 'var(--muted)' }}>No accounts yet.</p>
            <Link
              href="/accounts"
              className="px-4 py-2 rounded-lg text-sm font-medium"
              style={{ background: 'var(--primary)', color: 'white' }}
            >
              Add Your First Account
            </Link>
          </div>
        ) : (
          <div className="space-y-3">
            {filteredAccounts.map(account => (
              <div
                key={account.id}
                className="rounded-xl overflow-hidden"
                style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}
              >
                {/* Account Header - Clickable */}
                <div
                  className="p-4 cursor-pointer hover:bg-opacity-80 transition-colors flex justify-between items-center"
                  onClick={() => setExpandedId(expandedId === account.id ? null : account.id)}
                  style={{ background: expandedId === account.id ? 'rgba(124, 58, 237, 0.1)' : 'transparent' }}
                >
                  <div className="flex items-center gap-4">
                    <div className="w-10 h-10 rounded-lg flex items-center justify-center text-white font-bold"
                      style={{ background: account.status === 'paused' ? 'var(--muted)' : 'var(--primary)' }}>
                      {account.name.charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div className="flex items-center gap-2">
                        <h2 className="text-lg font-semibold text-white">{account.name}</h2>
                        {account.status === 'paused' && (
                          <span className="px-2 py-0.5 rounded text-xs" style={{ background: 'var(--warning)', color: 'black' }}>
                            Paused
                          </span>
                        )}
                      </div>
                      <div className="flex gap-4 text-sm" style={{ color: 'var(--muted)' }}>
                        {account.domain && (
                          <a href={`https://${account.domain}`} target="_blank" rel="noopener noreferrer"
                            className="hover:underline" style={{ color: 'var(--accent)' }}
                            onClick={(e) => e.stopPropagation()}>
                            {account.domain}
                          </a>
                        )}
                        {account.hq && <span>{account.hq}</span>}
                        {account.linkedin_url && (
                          <a href={account.linkedin_url} target="_blank" rel="noopener noreferrer"
                            className="hover:underline" style={{ color: 'var(--accent)' }}
                            onClick={(e) => e.stopPropagation()}>
                            LinkedIn
                          </a>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="px-3 py-1 rounded-full text-xs font-medium"
                      style={{
                        background: account.tier === 'tier1' ? 'rgba(168, 85, 247, 0.2)' :
                                   account.tier === 'tier2' ? 'rgba(6, 182, 212, 0.2)' :
                                   account.tier === 'tier3' ? 'rgba(16, 185, 129, 0.2)' :
                                   'rgba(107, 114, 128, 0.2)',
                        color: account.tier === 'tier1' ? '#a855f7' :
                               account.tier === 'tier2' ? 'var(--accent)' :
                               account.tier === 'tier3' ? 'var(--success)' :
                               'var(--muted)'
                      }}>
                      {account.tier === 'tier1' ? 'Tier 1' :
                       account.tier === 'tier2' ? 'Tier 2' :
                       account.tier === 'tier3' ? 'Tier 3' : 'Unknown'}
                    </span>
                    <div className="flex items-center gap-2 px-3 py-1 rounded-full text-xs"
                      style={{ background: account.signals.length > 0 ? 'rgba(16, 185, 129, 0.2)' : 'rgba(107, 114, 128, 0.2)' }}>
                      <span style={{ color: account.signals.length > 0 ? 'var(--success)' : 'var(--muted)' }}>
                        {account.signals.length} signals
                      </span>
                    </div>
                    <svg className={`w-5 h-5 transition-transform ${expandedId === account.id ? 'rotate-180' : ''}`}
                      style={{ color: 'var(--muted)' }}
                      fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
                    </svg>
                  </div>
                </div>

                {/* Expanded Content */}
                {expandedId === account.id && (
                  <div className="p-4 border-t" style={{ borderColor: 'var(--card-border)' }}>
                    {/* Action Buttons */}
                    <div className="flex gap-2 mb-4">
                      <button
                        onClick={() => scanAccount(account.id, account.name)}
                        disabled={scanning === account.id}
                        className="px-4 py-2 rounded-lg text-sm font-medium transition-colors disabled:opacity-50"
                        style={{ background: 'var(--success)', color: 'white' }}
                      >
                        {scanning === account.id ? 'Scanning...' : 'Scan Now'}
                      </button>
                      <button
                        onClick={() => togglePause(account.id, account.status)}
                        className="px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                        style={{ background: account.status === 'paused' ? 'var(--accent)' : 'var(--warning)', color: account.status === 'paused' ? 'white' : 'black' }}
                      >
                        {account.status === 'paused' ? 'Resume' : 'Pause'}
                      </button>
                      <Link
                        href={`/accounts?edit=${account.id}`}
                        className="px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                        style={{ background: 'var(--card-border)', color: 'var(--foreground)' }}
                      >
                        Edit
                      </Link>
                    </div>

                    {/* Signals */}
                    {account.signals.length > 0 ? (
                      <div className="space-y-2">
                        <h3 className="text-sm font-medium mb-2" style={{ color: 'var(--muted)' }}>
                          Recent Signals
                        </h3>
                        {account.signals.slice(0, 5).map(signal => (
                          <div key={signal.id} className="flex items-start gap-4 text-sm p-3 rounded-lg"
                            style={{ background: 'var(--background)' }}>
                            <div className="flex-1">
                              <div className="font-medium text-white">{signal.title || signal.signal_type}</div>
                              <div style={{ color: 'var(--muted)' }}>
                                <span className="capitalize">{signal.source}</span>
                                {' • '}Found {new Date(signal.date_found).toLocaleDateString()}
                                {signal.date_posted && ` • Posted ${new Date(signal.date_posted).toLocaleDateString()}`}
                              </div>
                            </div>
                            {signal.url && (
                              <a href={signal.url} target="_blank" rel="noopener noreferrer"
                                className="px-3 py-1 rounded text-sm"
                                style={{ background: 'var(--primary)', color: 'white' }}>
                                View
                              </a>
                            )}
                            {signal.is_manual && (
                              <span className="text-xs px-2 py-1 rounded" style={{ background: 'var(--warning)', color: 'black' }}>
                                Manual
                              </span>
                            )}
                          </div>
                        ))}
                        {account.signals.length > 5 && (
                          <div className="text-sm" style={{ color: 'var(--muted)' }}>
                            +{account.signals.length - 5} more signals
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="text-sm" style={{ color: 'var(--muted)' }}>
                        No signals found yet. Click "Scan Now" to search for signals.
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
