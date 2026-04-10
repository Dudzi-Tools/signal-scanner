'use client';

import { useEffect, useState } from 'react';
import { supabase, Account, Signal } from '@/lib/supabase';
import Link from 'next/link';

export default function SignalsPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [signals, setSignals] = useState<Signal[]>([]);
  const [loading, setLoading] = useState(true);
  const [adding, setAdding] = useState(false);
  const [scanning, setScanning] = useState<string | null>(null);

  const [form, setForm] = useState({
    account_id: '',
    signal_type: 'news',
    title: '',
    url: '',
    date_posted: ''
  });

  useEffect(() => {
    loadData();
  }, []);

  async function loadData() {
    setLoading(true);

    const [accountsResult, signalsResult] = await Promise.all([
      supabase.from('accounts').select('*').order('name'),
      supabase.from('signals').select('*').order('date_found', { ascending: false }).limit(50)
    ]);

    if (accountsResult.data) setAccounts(accountsResult.data);
    if (signalsResult.data) setSignals(signalsResult.data);

    setLoading(false);
  }

  async function addSignal(e: React.FormEvent) {
    e.preventDefault();
    if (!form.account_id || !form.title) return;

    setAdding(true);

    const { data, error } = await supabase
      .from('signals')
      .insert({
        account_id: form.account_id,
        signal_type: form.signal_type,
        title: form.title,
        url: form.url || null,
        date_posted: form.date_posted || null,
        source: 'manual',
        is_manual: true
      })
      .select()
      .single();

    if (error) {
      console.error('Error adding signal:', error);
      alert('Error adding signal: ' + error.message);
    } else if (data) {
      setSignals([data, ...signals]);
      setForm({
        account_id: '',
        signal_type: 'news',
        title: '',
        url: '',
        date_posted: ''
      });
    }

    setAdding(false);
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
        loadData();
      } else {
        alert('Scan error: ' + (result.error || 'Unknown error'));
      }
    } catch (error) {
      console.error('Scan error:', error);
      alert('Failed to scan');
    }

    setScanning(null);
  }

  async function deleteSignal(id: string) {
    if (!confirm('Delete this signal?')) return;

    const { error } = await supabase
      .from('signals')
      .delete()
      .eq('id', id);

    if (error) {
      alert('Error deleting signal');
    } else {
      setSignals(signals.filter(s => s.id !== id));
    }
  }

  const getAccountName = (accountId: string) => {
    return accounts.find(a => a.id === accountId)?.name || 'Unknown';
  };

  return (
    <div className="min-h-screen" style={{ background: 'var(--background)' }}>
      {/* Header */}
      <header style={{ background: 'var(--card-bg)', borderBottom: '1px solid var(--card-border)' }}>
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-4">
              <Link href="/" style={{ color: 'var(--muted)' }} className="hover:text-white transition-colors">
                &larr; Dashboard
              </Link>
              <h1 className="text-xl font-bold text-white">Signals</h1>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Add Manual Signal Form */}
          <div className="lg:col-span-1">
            <div className="rounded-xl p-6 sticky top-4" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
              <h2 className="text-lg font-semibold text-white mb-4">Add Manual Signal</h2>
              <form onSubmit={addSignal} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-white mb-1">Account</label>
                  <select
                    value={form.account_id}
                    onChange={(e) => setForm({ ...form, account_id: e.target.value })}
                    required
                    className="w-full px-3 py-2 rounded-lg"
                    style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
                  >
                    <option value="">Select account...</option>
                    {accounts.map(a => (
                      <option key={a.id} value={a.id}>{a.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-white mb-1">Signal Type</label>
                  <select
                    value={form.signal_type}
                    onChange={(e) => setForm({ ...form, signal_type: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg"
                    style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
                  >
                    <option value="news">News</option>
                    <option value="blog">Blog</option>
                    <option value="job_posting">Job Posting</option>
                    <option value="linkedin">LinkedIn</option>
                    <option value="reddit">Reddit</option>
                    <option value="podcast">Podcast</option>
                    <option value="conference">Conference</option>
                    <option value="sec_filing">SEC Filing</option>
                    <option value="other">Other</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium text-white mb-1">Title / Description</label>
                  <input
                    type="text"
                    value={form.title}
                    onChange={(e) => setForm({ ...form, title: e.target.value })}
                    required
                    placeholder="What did you find?"
                    className="w-full px-3 py-2 rounded-lg"
                    style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-white mb-1">URL (optional)</label>
                  <input
                    type="url"
                    value={form.url}
                    onChange={(e) => setForm({ ...form, url: e.target.value })}
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-lg"
                    style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
                  />
                </div>

                <div>
                  <label className="block text-sm font-medium text-white mb-1">Date Posted (optional)</label>
                  <input
                    type="date"
                    value={form.date_posted}
                    onChange={(e) => setForm({ ...form, date_posted: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg"
                    style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
                  />
                </div>

                <button
                  type="submit"
                  disabled={adding || !form.account_id || !form.title}
                  className="w-full px-4 py-2 rounded-lg font-medium disabled:opacity-50 transition-colors"
                  style={{ background: 'var(--primary)', color: 'white' }}
                >
                  {adding ? 'Adding...' : 'Add Signal'}
                </button>
              </form>

              {/* Quick Scan */}
              <div className="mt-6 pt-6" style={{ borderTop: '1px solid var(--card-border)' }}>
                <h3 className="text-sm font-medium text-white mb-2">Quick Scan Account</h3>
                <p className="text-xs mb-3" style={{ color: 'var(--muted)' }}>
                  Run an automated scan for one account
                </p>
                <select
                  onChange={(e) => {
                    const account = accounts.find(a => a.id === e.target.value);
                    if (account) {
                      scanAccount(account.id, account.name);
                      e.target.value = '';
                    }
                  }}
                  disabled={!!scanning}
                  className="w-full px-3 py-2 rounded-lg"
                  style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
                >
                  <option value="">
                    {scanning ? 'Scanning...' : 'Select account to scan...'}
                  </option>
                  {accounts.map(a => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {/* Signals List */}
          <div className="lg:col-span-2">
            <div className="rounded-xl overflow-hidden" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
              <div className="p-4" style={{ borderBottom: '1px solid var(--card-border)' }}>
                <h2 className="text-lg font-semibold text-white">Recent Signals ({signals.length})</h2>
              </div>

              {loading ? (
                <div className="p-8 text-center" style={{ color: 'var(--muted)' }}>Loading...</div>
              ) : signals.length === 0 ? (
                <div className="p-8 text-center" style={{ color: 'var(--muted)' }}>
                  No signals yet. Add one manually or scan an account.
                </div>
              ) : (
                <div>
                  {signals.map(signal => (
                    <div key={signal.id} className="p-4" style={{ borderBottom: '1px solid var(--card-border)' }}>
                      <div className="flex justify-between items-start">
                        <div className="flex-1">
                          <div className="flex items-center gap-2 mb-1">
                            <span className="font-medium text-white">
                              {signal.title}
                            </span>
                            {signal.is_manual && (
                              <span className="text-xs px-2 py-0.5 rounded"
                                style={{ background: 'var(--warning)', color: 'black' }}>
                                Manual
                              </span>
                            )}
                          </div>
                          <div className="text-sm" style={{ color: 'var(--muted)' }}>
                            <span className="font-medium" style={{ color: 'var(--accent)' }}>{getAccountName(signal.account_id)}</span>
                            {' • '}
                            <span className="capitalize">{signal.signal_type.replace('_', ' ')}</span>
                            {' • '}
                            Found {new Date(signal.date_found).toLocaleDateString()}
                            {signal.date_posted && (
                              <> • Posted {new Date(signal.date_posted).toLocaleDateString()}</>
                            )}
                          </div>
                        </div>
                        <div className="flex gap-2 ml-4">
                          {signal.url && (
                            <a
                              href={signal.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-3 py-1 text-sm rounded-lg"
                              style={{ background: 'var(--primary)', color: 'white' }}
                            >
                              View
                            </a>
                          )}
                          <button
                            onClick={() => deleteSignal(signal.id)}
                            className="px-3 py-1 text-sm rounded-lg"
                            style={{ color: 'var(--danger)' }}
                          >
                            Delete
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
