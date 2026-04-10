'use client';

import { useEffect, useState } from 'react';
import { supabase, Account, Signal } from '@/lib/supabase';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';

type SignalWithStatus = Signal & { is_valuable?: boolean };

export default function AccountDetailPage() {
  const params = useParams();
  const router = useRouter();
  const accountId = params.id as string;

  const [account, setAccount] = useState<Account | null>(null);
  const [signals, setSignals] = useState<SignalWithStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [editForm, setEditForm] = useState<Partial<Account>>({});
  const [scanning, setScanning] = useState(false);
  const [filter, setFilter] = useState<'all' | 'valuable' | 'new'>('all');

  useEffect(() => {
    loadData();
  }, [accountId]);

  async function loadData() {
    setLoading(true);

    const [accountResult, signalsResult] = await Promise.all([
      supabase.from('accounts').select('*').eq('id', accountId).single(),
      supabase.from('signals').select('*').eq('account_id', accountId).order('date_found', { ascending: false })
    ]);

    if (accountResult.data) {
      setAccount(accountResult.data);
      setEditForm(accountResult.data);
    }
    if (signalsResult.data) {
      setSignals(signalsResult.data);
    }

    setLoading(false);
  }

  async function saveAccount() {
    if (!account) return;

    const { error } = await supabase
      .from('accounts')
      .update({
        name: editForm.name,
        domain: editForm.domain,
        linkedin_url: editForm.linkedin_url,
        hq: editForm.hq,
        tier: editForm.tier,
        updated_at: new Date().toISOString()
      })
      .eq('id', accountId);

    if (error) {
      alert('Error saving: ' + error.message);
    } else {
      setAccount({ ...account, ...editForm });
      setEditing(false);
    }
  }

  async function scanAccount() {
    if (!account) return;
    setScanning(true);

    try {
      const response = await fetch('/api/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountId: account.id, accountName: account.name })
      });

      const result = await response.json();
      if (response.ok) {
        alert(`Found ${result.found} results, ${result.new} new signals.`);
        loadData();
      } else {
        alert('Error: ' + (result.error || 'Unknown'));
      }
    } catch (err) {
      alert('Scan failed');
    }

    setScanning(false);
  }

  async function markValuable(signalId: string, valuable: boolean) {
    const { error } = await supabase
      .from('signals')
      .update({ is_valuable: valuable })
      .eq('id', signalId);

    if (!error) {
      setSignals(signals.map(s =>
        s.id === signalId ? { ...s, is_valuable: valuable } : s
      ));
    }
  }

  async function dismissSignal(signalId: string) {
    if (!confirm('Dismiss this signal? It will be deleted.')) return;

    const { error } = await supabase
      .from('signals')
      .delete()
      .eq('id', signalId);

    if (!error) {
      setSignals(signals.filter(s => s.id !== signalId));
    }
  }

  async function deleteAccount() {
    if (!confirm('Delete this account and all its signals? This cannot be undone.')) return;

    const { error } = await supabase
      .from('accounts')
      .delete()
      .eq('id', accountId);

    if (!error) {
      router.push('/');
    } else {
      alert('Error deleting account');
    }
  }

  const filteredSignals = signals.filter(s => {
    if (filter === 'all') return true;
    if (filter === 'valuable') return s.is_valuable;
    if (filter === 'new') return !s.is_valuable;
    return true;
  });

  const valuableCount = signals.filter(s => s.is_valuable).length;

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--background)' }}>
        <div style={{ color: 'var(--muted)' }}>Loading...</div>
      </div>
    );
  }

  if (!account) {
    return (
      <div className="min-h-screen flex items-center justify-center" style={{ background: 'var(--background)' }}>
        <div className="text-center">
          <div className="text-xl text-white mb-4">Account not found</div>
          <Link href="/" className="px-4 py-2 rounded-lg" style={{ background: 'var(--primary)', color: 'white' }}>
            Back to Dashboard
          </Link>
        </div>
      </div>
    );
  }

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
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg flex items-center justify-center text-white font-bold"
                  style={{ background: 'var(--primary)' }}>
                  {account.name.charAt(0).toUpperCase()}
                </div>
                <div>
                  <h1 className="text-xl font-bold text-white">{account.name}</h1>
                  <div className="flex items-center gap-2 text-sm" style={{ color: 'var(--muted)' }}>
                    {account.domain && <span>{account.domain}</span>}
                    {account.hq && <span>• {account.hq}</span>}
                  </div>
                </div>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={scanAccount}
                disabled={scanning}
                className="px-4 py-2 rounded-lg text-sm font-medium disabled:opacity-50"
                style={{ background: 'var(--success)', color: 'white' }}
              >
                {scanning ? 'Scanning...' : 'Scan Now'}
              </button>
              <button
                onClick={() => setEditing(!editing)}
                className="px-4 py-2 rounded-lg text-sm font-medium"
                style={{ background: 'var(--card-border)', color: 'var(--foreground)' }}
              >
                {editing ? 'Cancel' : 'Edit'}
              </button>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        {/* Edit Form */}
        {editing && (
          <div className="rounded-xl p-6 mb-6" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
            <h2 className="text-lg font-semibold text-white mb-4">Edit Account</h2>
            <div className="grid grid-cols-2 gap-4 mb-4">
              <div>
                <label className="block text-sm font-medium text-white mb-1">Name</label>
                <input
                  type="text"
                  value={editForm.name || ''}
                  onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg"
                  style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-white mb-1">Domain</label>
                <input
                  type="text"
                  value={editForm.domain || ''}
                  onChange={(e) => setEditForm({ ...editForm, domain: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg"
                  style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-white mb-1">LinkedIn URL</label>
                <input
                  type="text"
                  value={editForm.linkedin_url || ''}
                  onChange={(e) => setEditForm({ ...editForm, linkedin_url: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg"
                  style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-white mb-1">Headquarters</label>
                <input
                  type="text"
                  value={editForm.hq || ''}
                  onChange={(e) => setEditForm({ ...editForm, hq: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg"
                  style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-white mb-1">Tier</label>
                <select
                  value={editForm.tier || 'unknown'}
                  onChange={(e) => setEditForm({ ...editForm, tier: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg"
                  style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
                >
                  <option value="tier1">Tier 1</option>
                  <option value="tier2">Tier 2</option>
                  <option value="tier3">Tier 3</option>
                  <option value="unknown">Unknown</option>
                </select>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={saveAccount}
                className="px-4 py-2 rounded-lg text-sm font-medium"
                style={{ background: 'var(--success)', color: 'white' }}
              >
                Save Changes
              </button>
              <button
                onClick={deleteAccount}
                className="px-4 py-2 rounded-lg text-sm font-medium"
                style={{ background: 'var(--danger)', color: 'white' }}
              >
                Delete Account
              </button>
            </div>
          </div>
        )}

        {/* Stats */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          <div className="p-4 rounded-xl" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
            <div className="text-2xl font-bold" style={{ color: 'var(--accent)' }}>{signals.length}</div>
            <div style={{ color: 'var(--muted)' }}>Total Signals</div>
          </div>
          <div className="p-4 rounded-xl" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
            <div className="text-2xl font-bold" style={{ color: 'var(--success)' }}>{valuableCount}</div>
            <div style={{ color: 'var(--muted)' }}>Valuable</div>
          </div>
          <div className="p-4 rounded-xl" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
            <div className="text-2xl font-bold" style={{ color: 'var(--warning)' }}>{signals.length - valuableCount}</div>
            <div style={{ color: 'var(--muted)' }}>To Review</div>
          </div>
        </div>

        {/* Signals Filter */}
        <div className="flex gap-2 mb-4">
          {(['all', 'valuable', 'new'] as const).map(f => (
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
              {f === 'all' ? `All (${signals.length})` :
               f === 'valuable' ? `Valuable (${valuableCount})` :
               `To Review (${signals.length - valuableCount})`}
            </button>
          ))}
        </div>

        {/* Signals List */}
        <div className="rounded-xl overflow-hidden" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
          <div className="p-4" style={{ borderBottom: '1px solid var(--card-border)' }}>
            <h2 className="text-lg font-semibold text-white">Signals</h2>
          </div>

          {filteredSignals.length === 0 ? (
            <div className="p-8 text-center" style={{ color: 'var(--muted)' }}>
              {signals.length === 0 ? 'No signals yet. Click "Scan Now" to search.' : 'No signals match this filter.'}
            </div>
          ) : (
            <div className="divide-y" style={{ borderColor: 'var(--card-border)' }}>
              {filteredSignals.map(signal => (
                <div key={signal.id} className="p-4 hover:bg-opacity-50 transition-colors"
                  style={{ background: signal.is_valuable ? 'rgba(16, 185, 129, 0.05)' : 'transparent' }}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <span className="font-medium text-white truncate">{signal.title}</span>
                        <span className="px-2 py-0.5 rounded text-xs capitalize shrink-0"
                          style={{ background: 'rgba(124, 58, 237, 0.2)', color: 'var(--primary)' }}>
                          {signal.signal_type.replace('_', ' ')}
                        </span>
                        {signal.is_manual && (
                          <span className="px-2 py-0.5 rounded text-xs shrink-0"
                            style={{ background: 'var(--warning)', color: 'black' }}>
                            Manual
                          </span>
                        )}
                        {signal.is_valuable && (
                          <span className="px-2 py-0.5 rounded text-xs shrink-0"
                            style={{ background: 'var(--success)', color: 'white' }}>
                            Valuable
                          </span>
                        )}
                      </div>
                      <div className="text-sm" style={{ color: 'var(--muted)' }}>
                        Found {new Date(signal.date_found).toLocaleDateString()}
                        {signal.date_posted && ` • Posted ${new Date(signal.date_posted).toLocaleDateString()}`}
                        {signal.source && ` • ${signal.source}`}
                      </div>
                      {signal.url && (
                        <a href={signal.url} target="_blank" rel="noopener noreferrer"
                          className="text-sm truncate block mt-1 hover:underline"
                          style={{ color: 'var(--accent)' }}>
                          {signal.url}
                        </a>
                      )}
                    </div>
                    <div className="flex gap-2 shrink-0">
                      {signal.url && (
                        <a
                          href={signal.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1.5 rounded-lg text-sm font-medium"
                          style={{ background: 'var(--primary)', color: 'white' }}
                        >
                          View
                        </a>
                      )}
                      <button
                        onClick={() => markValuable(signal.id, !signal.is_valuable)}
                        className="px-3 py-1.5 rounded-lg text-sm font-medium"
                        style={{
                          background: signal.is_valuable ? 'rgba(16, 185, 129, 0.2)' : 'var(--card-border)',
                          color: signal.is_valuable ? 'var(--success)' : 'var(--foreground)'
                        }}
                      >
                        {signal.is_valuable ? 'Unmark' : 'Valuable'}
                      </button>
                      <button
                        onClick={() => dismissSignal(signal.id)}
                        className="px-3 py-1.5 rounded-lg text-sm font-medium"
                        style={{ background: 'rgba(239, 68, 68, 0.2)', color: 'var(--danger)' }}
                      >
                        Dismiss
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
