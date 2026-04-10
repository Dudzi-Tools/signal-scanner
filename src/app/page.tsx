'use client';

import { useEffect, useState } from 'react';
import { supabase, Account, Signal } from '@/lib/supabase';
import Link from 'next/link';

type AccountWithSignals = Account & { signals: Signal[] };

export default function Home() {
  const [accounts, setAccounts] = useState<AccountWithSignals[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<string>('all');

  useEffect(() => {
    loadAccounts();
  }, []);

  async function loadAccounts() {
    setLoading(true);

    // Load accounts with their signals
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

    // Combine accounts with their signals
    const accountsWithSignals = (accountsData || []).map(account => ({
      ...account,
      signals: (signalsData || []).filter(s => s.account_id === account.id)
    }));

    setAccounts(accountsWithSignals);
    setLoading(false);
  }

  const filteredAccounts = accounts.filter(account => {
    if (filter === 'all') return true;
    if (filter === 'with-signals') return account.signals.length > 0;
    return account.tier === filter;
  });

  const totalSignals = accounts.reduce((sum, a) => sum + a.signals.length, 0);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex justify-between items-center">
            <h1 className="text-2xl font-bold text-gray-900">Signal Scanner</h1>
            <nav className="flex gap-4">
              <Link
                href="/accounts"
                className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
              >
                Manage Accounts
              </Link>
              <Link
                href="/signals"
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
              >
                Add Signals
              </Link>
              <Link
                href="/keywords"
                className="px-4 py-2 bg-gray-200 text-gray-800 rounded-lg hover:bg-gray-300"
              >
                Keywords
              </Link>
            </nav>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        {/* Stats */}
        <div className="grid grid-cols-4 gap-4 mb-8">
          <div className="bg-white p-4 rounded-lg shadow">
            <div className="text-3xl font-bold text-blue-600">{accounts.length}</div>
            <div className="text-gray-600">Total Accounts</div>
          </div>
          <div className="bg-white p-4 rounded-lg shadow">
            <div className="text-3xl font-bold text-green-600">{totalSignals}</div>
            <div className="text-gray-600">Total Signals</div>
          </div>
          <div className="bg-white p-4 rounded-lg shadow">
            <div className="text-3xl font-bold text-purple-600">
              {accounts.filter(a => a.signals.length > 0).length}
            </div>
            <div className="text-gray-600">Accounts with Signals</div>
          </div>
          <div className="bg-white p-4 rounded-lg shadow">
            <div className="text-3xl font-bold text-orange-600">
              {accounts.filter(a => a.tier === 'tier1').length}
            </div>
            <div className="text-gray-600">Tier 1 Accounts</div>
          </div>
        </div>

        {/* Filter */}
        <div className="mb-6 flex gap-2">
          <button
            onClick={() => setFilter('all')}
            className={`px-4 py-2 rounded-lg ${filter === 'all' ? 'bg-blue-600 text-white' : 'bg-white text-gray-700'}`}
          >
            All
          </button>
          <button
            onClick={() => setFilter('with-signals')}
            className={`px-4 py-2 rounded-lg ${filter === 'with-signals' ? 'bg-blue-600 text-white' : 'bg-white text-gray-700'}`}
          >
            With Signals
          </button>
          <button
            onClick={() => setFilter('tier1')}
            className={`px-4 py-2 rounded-lg ${filter === 'tier1' ? 'bg-blue-600 text-white' : 'bg-white text-gray-700'}`}
          >
            Tier 1
          </button>
          <button
            onClick={() => setFilter('tier2')}
            className={`px-4 py-2 rounded-lg ${filter === 'tier2' ? 'bg-blue-600 text-white' : 'bg-white text-gray-700'}`}
          >
            Tier 2
          </button>
        </div>

        {/* Accounts List */}
        {loading ? (
          <div className="text-center py-12 text-gray-500">Loading accounts...</div>
        ) : filteredAccounts.length === 0 ? (
          <div className="text-center py-12">
            <p className="text-gray-500 mb-4">No accounts yet.</p>
            <Link
              href="/accounts"
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700"
            >
              Add Your First Account
            </Link>
          </div>
        ) : (
          <div className="space-y-4">
            {filteredAccounts.map(account => (
              <div key={account.id} className="bg-white rounded-lg shadow p-6">
                <div className="flex justify-between items-start mb-4">
                  <div>
                    <h2 className="text-xl font-semibold text-gray-900">{account.name}</h2>
                    <div className="flex gap-4 text-sm text-gray-500 mt-1">
                      {account.domain && (
                        <a href={`https://${account.domain}`} target="_blank" rel="noopener noreferrer" className="hover:text-blue-600">
                          {account.domain}
                        </a>
                      )}
                      {account.hq && <span>{account.hq}</span>}
                      {account.linkedin_url && (
                        <a href={account.linkedin_url} target="_blank" rel="noopener noreferrer" className="hover:text-blue-600">
                          LinkedIn
                        </a>
                      )}
                    </div>
                  </div>
                  <span className={`px-3 py-1 rounded-full text-sm ${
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

                {/* Signals for this account */}
                {account.signals.length > 0 ? (
                  <div className="border-t pt-4">
                    <h3 className="text-sm font-medium text-gray-700 mb-2">
                      Signals ({account.signals.length})
                    </h3>
                    <div className="space-y-2">
                      {account.signals.slice(0, 5).map(signal => (
                        <div key={signal.id} className="flex items-start gap-4 text-sm bg-gray-50 p-3 rounded">
                          <div className="flex-1">
                            <div className="font-medium text-gray-900">{signal.title || signal.signal_type}</div>
                            <div className="text-gray-500">
                              {signal.source} • Found {new Date(signal.date_found).toLocaleDateString()}
                              {signal.date_posted && ` • Posted ${new Date(signal.date_posted).toLocaleDateString()}`}
                            </div>
                          </div>
                          {signal.url && (
                            <a
                              href={signal.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-600 hover:text-blue-800"
                            >
                              View
                            </a>
                          )}
                          {signal.is_manual && (
                            <span className="text-xs bg-yellow-100 text-yellow-800 px-2 py-1 rounded">Manual</span>
                          )}
                        </div>
                      ))}
                      {account.signals.length > 5 && (
                        <div className="text-sm text-gray-500">
                          +{account.signals.length - 5} more signals
                        </div>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="border-t pt-4 text-sm text-gray-500">
                    No signals found yet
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
