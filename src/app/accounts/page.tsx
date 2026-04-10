'use client';

import { useEffect, useState, useRef } from 'react';
import { supabase, Account } from '@/lib/supabase';
import Link from 'next/link';

export default function AccountsPage() {
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);
  const [newAccountName, setNewAccountName] = useState('');
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<Account>>({});
  const [importing, setImporting] = useState(false);
  const [resolving, setResolving] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadAccounts();
  }, []);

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
      // Auto-resolve the new account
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
        // Update the account in state
        setAccounts(accounts.map(a =>
          a.id === id ? { ...a, ...result.account, status: 'resolved' } : a
        ));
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

    // Skip header row if it looks like one
    const startIndex = lines[0]?.toLowerCase().includes('name') ||
                       lines[0]?.toLowerCase().includes('company') ? 1 : 0;

    const names = lines.slice(startIndex).map(line => {
      // Handle CSV with commas - take first column
      const parts = line.split(',');
      return parts[0].trim().replace(/^["']|["']$/g, '');
    }).filter(name => name);

    if (names.length === 0) {
      alert('No valid company names found in file');
      setImporting(false);
      return;
    }

    // Insert all accounts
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
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-4">
              <Link href="/" className="text-gray-500 hover:text-gray-700">
                &larr; Dashboard
              </Link>
              <h1 className="text-2xl font-bold text-gray-900">Manage Accounts</h1>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        {/* Add Account Form */}
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">Add Account</h2>

          <form onSubmit={addAccount} className="flex gap-4 mb-4">
            <input
              type="text"
              value={newAccountName}
              onChange={(e) => setNewAccountName(e.target.value)}
              placeholder="Enter company name..."
              className="flex-1 px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="submit"
              disabled={adding || !newAccountName.trim()}
              className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {adding ? 'Adding...' : 'Add Account'}
            </button>
          </form>

          <div className="border-t pt-4">
            <h3 className="text-sm font-medium text-gray-700 mb-2">Bulk Import (CSV)</h3>
            <p className="text-sm text-gray-500 mb-2">
              Upload a CSV file with company names. First column should contain company names.
            </p>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,.txt"
              onChange={handleFileUpload}
              disabled={importing}
              className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-blue-50 file:text-blue-700 hover:file:bg-blue-100"
            />
            {importing && <p className="text-sm text-blue-600 mt-2">Importing accounts...</p>}
          </div>
        </div>

        {/* Accounts List */}
        <div className="bg-white rounded-lg shadow">
          <div className="p-4 border-b">
            <h2 className="text-lg font-semibold">
              Accounts ({accounts.length})
            </h2>
          </div>

          {loading ? (
            <div className="p-8 text-center text-gray-500">Loading...</div>
          ) : accounts.length === 0 ? (
            <div className="p-8 text-center text-gray-500">
              No accounts yet. Add one above or import from CSV.
            </div>
          ) : (
            <div className="divide-y">
              {accounts.map(account => (
                <div key={account.id} className="p-4">
                  {editingId === account.id ? (
                    // Edit Mode
                    <div className="space-y-3">
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                          <input
                            type="text"
                            value={editForm.name || ''}
                            onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                            className="w-full px-3 py-2 border rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Domain</label>
                          <input
                            type="text"
                            value={editForm.domain || ''}
                            onChange={(e) => setEditForm({ ...editForm, domain: e.target.value })}
                            placeholder="example.com"
                            className="w-full px-3 py-2 border rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">LinkedIn URL</label>
                          <input
                            type="text"
                            value={editForm.linkedin_url || ''}
                            onChange={(e) => setEditForm({ ...editForm, linkedin_url: e.target.value })}
                            placeholder="https://linkedin.com/company/..."
                            className="w-full px-3 py-2 border rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Headquarters</label>
                          <input
                            type="text"
                            value={editForm.hq || ''}
                            onChange={(e) => setEditForm({ ...editForm, hq: e.target.value })}
                            placeholder="City, State"
                            className="w-full px-3 py-2 border rounded-lg"
                          />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Tier</label>
                          <select
                            value={editForm.tier || 'unknown'}
                            onChange={(e) => setEditForm({ ...editForm, tier: e.target.value })}
                            className="w-full px-3 py-2 border rounded-lg"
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
                          className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                        >
                          Save
                        </button>
                        <button
                          onClick={() => { setEditingId(null); setEditForm({}); }}
                          className="px-4 py-2 bg-gray-200 text-gray-700 rounded-lg hover:bg-gray-300"
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : (
                    // View Mode
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="flex items-center gap-3">
                          <span className="font-medium text-gray-900">{account.name}</span>
                          <span className={`px-2 py-0.5 rounded text-xs ${
                            account.status === 'resolved' ? 'bg-green-100 text-green-800' : 'bg-yellow-100 text-yellow-800'
                          }`}>
                            {account.status}
                          </span>
                          <span className={`px-2 py-0.5 rounded text-xs ${
                            account.tier === 'tier1' ? 'bg-purple-100 text-purple-800' :
                            account.tier === 'tier2' ? 'bg-blue-100 text-blue-800' :
                            account.tier === 'tier3' ? 'bg-green-100 text-green-800' :
                            'bg-gray-100 text-gray-800'
                          }`}>
                            {account.tier === 'tier1' ? 'Tier 1' :
                             account.tier === 'tier2' ? 'Tier 2' :
                             account.tier === 'tier3' ? 'Tier 3' : 'Unknown'}
                          </span>
                        </div>
                        <div className="text-sm text-gray-500 mt-1">
                          {account.domain && <span className="mr-4">{account.domain}</span>}
                          {account.hq && <span className="mr-4">{account.hq}</span>}
                          {account.linkedin_url && <span>LinkedIn</span>}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        {account.status === 'pending' && (
                          <button
                            onClick={() => resolveAccount(account.id, account.name)}
                            disabled={resolving === account.id}
                            className="px-3 py-1 text-sm bg-blue-100 text-blue-700 rounded hover:bg-blue-200 disabled:opacity-50"
                          >
                            {resolving === account.id ? 'Resolving...' : 'Resolve'}
                          </button>
                        )}
                        <button
                          onClick={() => startEdit(account)}
                          className="px-3 py-1 text-sm bg-gray-100 text-gray-700 rounded hover:bg-gray-200"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => deleteAccount(account.id)}
                          className="px-3 py-1 text-sm bg-red-100 text-red-700 rounded hover:bg-red-200"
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
    </div>
  );
}
