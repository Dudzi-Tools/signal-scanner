'use client';

import { Suspense, useEffect, useState, useRef } from 'react';
import { supabase, Account } from '@/lib/supabase';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';

function AccountsContent() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [newAccountName, setNewAccountName] = useState('');
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<Account>>({});
  const [importing, setImporting] = useState(false);
  const [resolving, setResolving] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const searchParams = useSearchParams();

  useEffect(() => {
    loadAccounts();
  }, []);

  useEffect(() => {
    const editId = searchParams.get('edit');
    if (editId && accounts.length > 0) {
      const account = accounts.find(a => a.id === editId);
      if (account) {
        startEdit(account);
      }
    }
  }, [searchParams, accounts]);

  async function loadAccounts() {
    setLoading(true);
    const { data, error } = await supabase
      .from('accounts')
      .select('*')
      .order('name');

    if (error) {
      console.error('Error loading accounts:', error);
    } else {
      setAccounts(data || []);
    }
    setLoading(false);
  }

  async function addAccount(e: React.FormEvent) {
    e.preventDefault();
    if (!newAccountName.trim()) return;

    setAdding(true);
    const { data, error } = await supabase
      .from('accounts')
      .insert({ name: newAccountName.trim(), status: 'pending' })
      .select()
      .single();

    if (error) {
      console.error('Error adding account:', error);
      alert('Error adding account: ' + error.message);
    } else if (data) {
      setAccounts([...accounts, data]);
      setNewAccountName('');
      resolveAccount(data.id, data.name);
    }
    setAdding(false);
  }

  async function resolveAccount(id: string, name: string) {
    setResolving(id);
    try {
      const response = await fetch('/api/resolve', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ accountId: id, companyName: name })
      });

      if (response.ok) {
        const result = await response.json();
        setAccounts(accounts.map(a =>
          a.id === id ? { ...a, ...result.account, status: 'resolved' } : a
        ));
        loadAccounts();
      }
    } catch (error) {
      console.error('Error resolving account:', error);
    }
    setResolving(null);
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setImporting(true);
    const text = await file.text();
    const lines = text.split('\n').filter(line => line.trim());

    const startIndex = lines[0]?.toLowerCase().includes('name') ||
                       lines[0]?.toLowerCase().includes('company') ? 1 : 0;

    const names = lines.slice(startIndex).map(line => {
      const parts = line.split(',');
      return parts[0].trim().replace(/^["']|["']$/g, '');
    }).filter(name => name);

    if (names.length === 0) {
      alert('No valid company names found in file');
      setImporting(false);
      return;
    }

    const { data, error } = await supabase
      .from('accounts')
      .insert(names.map(name => ({ name, status: 'pending' })))
      .select();

    if (error) {
      console.error('Error importing accounts:', error);
      alert('Error importing accounts: ' + error.message);
    } else {
      alert(`Successfully imported ${data?.length || 0} accounts`);
      loadAccounts();
    }

    setImporting(false);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  }

  function startEdit(account: Account) {
    setEditingId(account.id);
    setEditForm({
      name: account.name,
      domain: account.domain || '',
      linkedin_url: account.linkedin_url || '',
      hq: account.hq || '',
      tier: account.tier
    });
  }

  async function saveEdit() {
    if (!editingId) return;

    const { error } = await supabase
      .from('accounts')
      .update({
        ...editForm,
        updated_at: new Date().toISOString()
      })
      .eq('id', editingId);

    if (error) {
      console.error('Error updating account:', error);
      alert('Error updating account: ' + error.message);
    } else {
      setAccounts(accounts.map(a =>
        a.id === editingId ? { ...a, ...editForm } : a
      ));
      setEditingId(null);
      setEditForm({});
    }
  }

  async function deleteAccount(id: string) {
    if (!confirm('Are you sure you want to delete this account? All signals will also be deleted.')) {
      return;
    }

    const { error } = await supabase
      .from('accounts')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error deleting account:', error);
      alert('Error deleting account: ' + error.message);
    } else {
      setAccounts(accounts.filter(a => a.id !== id));
    }
  }

  return (
    <>
      {/* Header */}
      <header style={{ background: 'var(--card-bg)', borderBottom: '1px solid var(--card-border)' }}>
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-4">
              <Link href="/" style={{ color: 'var(--muted)' }} className="hover:text-white transition-colors">
                &larr; Dashboard
              </Link>
              <h1 className="text-xl font-bold text-white">Manage Accounts</h1>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        {/* Add Account Form */}
        <div className="rounded-xl p-6 mb-6" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
          <h2 className="text-lg font-semibold text-white mb-4">Add Account</h2>

          <form onSubmit={addAccount} className="flex gap-4 mb-4">
            <input
              type="text"
              value={newAccountName}
              onChange={(e) => setNewAccountName(e.target.value)}
              placeholder="Enter company name..."
              className="flex-1 px-4 py-2 rounded-lg focus:outline-none focus:ring-2"
              style={{
                background: 'var(--background)',
                border: '1px solid var(--card-border)',
                color: 'var(--foreground)'
              }}
            />
            <button
              type="submit"
              disabled={adding || !newAccountName.trim()}
              className="px-6 py-2 rounded-lg font-medium disabled:opacity-50 transition-colors"
              style={{ background: 'var(--primary)', color: 'white' }}
            >
              {adding ? 'Adding...' : 'Add Account'}
            </button>
          </form>

          <div className="pt-4" style={{ borderTop: '1px solid var(--card-border)' }}>
            <h3 className="text-sm font-medium text-white mb-2">Bulk Import (CSV)</h3>
            <p className="text-sm mb-2" style={{ color: 'var(--muted)' }}>
              Upload a CSV file with company names. First column should contain company names.
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.txt"
              onChange={handleFileUpload}
              disabled={importing}
              className="block w-full text-sm file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:cursor-pointer"
              style={{ color: 'var(--muted)' }}
            />
            {importing && <p className="text-sm mt-2" style={{ color: 'var(--accent)' }}>Importing accounts...</p>}
          </div>
        </div>

        {/* Accounts List */}
        <div className="rounded-xl overflow-hidden" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
          <div className="p-4" style={{ borderBottom: '1px solid var(--card-border)' }}>
            <h2 className="text-lg font-semibold text-white">
              Accounts ({accounts.length})
            </h2>
          </div>

          {loading ? (
            <div className="p-8 text-center" style={{ color: 'var(--muted)' }}>Loading...</div>
          ) : accounts.length === 0 ? (
            <div className="p-8 text-center" style={{ color: 'var(--muted)' }}>
              No accounts yet. Add one above or import from CSV.
            </div>
          ) : (
            <div>
              {accounts.map(account => (
                <div key={account.id} className="p-4" style={{ borderBottom: '1px solid var(--card-border)' }}>
                  {editingId === account.id ? (
                    // Edit Mode
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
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
                            placeholder="example.com"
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
                            placeholder="https://linkedin.com/company/..."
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
                            placeholder="City, State"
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
                          onClick={saveEdit}
                          className="px-4 py-2 rounded-lg text-sm font-medium"
                          style={{ background: 'var(--success)', color: 'white' }}
                        >
                          Save
                        </button>
                        <button
                          onClick={() => { setEditingId(null); setEditForm({}); }}
                          className="px-4 py-2 rounded-lg text-sm font-medium"
                          style={{ background: 'var(--card-border)', color: 'var(--foreground)' }}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    // View Mode
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg flex items-center justify-center text-white font-bold"
                          style={{ background: 'var(--primary)' }}>
                          {account.name.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-white">{account.name}</span>
                            <span className="px-2 py-0.5 rounded text-xs"
                              style={{
                                background: account.status === 'resolved' ? 'rgba(16, 185, 129, 0.2)' :
                                           account.status === 'paused' ? 'rgba(245, 158, 11, 0.2)' :
                                           'rgba(107, 114, 128, 0.2)',
                                color: account.status === 'resolved' ? 'var(--success)' :
                                       account.status === 'paused' ? 'var(--warning)' :
                                       'var(--muted)'
                              }}>
                              {account.status}
                            </span>
                            <span className="px-2 py-0.5 rounded text-xs"
                              style={{
                                background: account.tier === 'tier1' ? 'rgba(168, 85, 247, 0.2)' :
                                           account.tier === 'tier2' ? 'rgba(6, 182, 212, 0.2)' :
                                           'rgba(107, 114, 128, 0.2)',
                                color: account.tier === 'tier1' ? '#a855f7' :
                                       account.tier === 'tier2' ? 'var(--accent)' :
                                       'var(--muted)'
                              }}>
                              {account.tier === 'tier1' ? 'Tier 1' :
                               account.tier === 'tier2' ? 'Tier 2' :
                               account.tier === 'tier3' ? 'Tier 3' : 'Unknown'}
                            </span>
                          </div>
                          <div className="text-sm mt-1" style={{ color: 'var(--muted)' }}>
                            {account.domain && <span className="mr-4">{account.domain}</span>}
                            {account.hq && <span className="mr-4">{account.hq}</span>}
                            {account.linkedin_url && <span>LinkedIn</span>}
                          </div>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        {account.status === 'pending' && (
                          <button
                            onClick={() => resolveAccount(account.id, account.name)}
                            disabled={resolving === account.id}
                            className="px-3 py-1 text-sm rounded-lg disabled:opacity-50"
                            style={{ background: 'var(--accent)', color: 'white' }}
                          >
                            {resolving === account.id ? 'Resolving...' : 'Resolve'}
                          </button>
                        )}
                        <button
                          onClick={() => startEdit(account)}
                          className="px-3 py-1 text-sm rounded-lg"
                          style={{ background: 'var(--card-border)', color: 'var(--foreground)' }}
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => deleteAccount(account.id)}
                          className="px-3 py-1 text-sm rounded-lg"
                          style={{ background: 'rgba(239, 68, 68, 0.2)', color: 'var(--danger)' }}
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </>
  );
}

export default function AccountsPage() {
  return (
    <div className="min-h-screen" style={{ background: 'var(--background)' }}>
      <Suspense fallback={<div className="p-8 text-center" style={{ color: 'var(--muted)' }}>Loading...</div>}>
        <AccountsContent />
      </Suspense>
    </div>
  );
}
