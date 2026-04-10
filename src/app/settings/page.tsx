'use client';

import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import Link from 'next/link';

export default function SettingsPage() {
  const [scanFrequency, setScanFrequency] = useState('monthly');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [accountStats, setAccountStats] = useState({ total: 0, active: 0, paused: 0 });

  useEffect(() => {
    loadSettings();
  }, []);

  async function loadSettings() {
    setLoading(true);

    // Load scan frequency setting
    const { data: settings } = await supabase
      .from('settings')
      .select('*')
      .eq('key', 'scan_frequency')
      .single();

    if (settings) {
      setScanFrequency(settings.value || 'monthly');
    }

    // Load account stats
    const { data: accounts } = await supabase
      .from('accounts')
      .select('status');

    if (accounts) {
      setAccountStats({
        total: accounts.length,
        active: accounts.filter(a => a.status !== 'paused').length,
        paused: accounts.filter(a => a.status === 'paused').length
      });
    }

    setLoading(false);
  }

  async function saveScanFrequency(frequency: string) {
    setSaving(true);
    setScanFrequency(frequency);

    const { error } = await supabase
      .from('settings')
      .upsert({
        key: 'scan_frequency',
        value: frequency,
        updated_at: new Date().toISOString()
      }, { onConflict: 'key' });

    if (error) {
      console.error('Error saving setting:', error);
      alert('Error saving setting');
    }

    setSaving(false);
  }

  async function pauseAllAccounts() {
    if (!confirm('Pause all accounts? They will not be included in scheduled scans.')) return;

    const { error } = await supabase
      .from('accounts')
      .update({ status: 'paused' })
      .neq('status', 'paused');

    if (!error) {
      loadSettings();
    }
  }

  async function resumeAllAccounts() {
    if (!confirm('Resume all paused accounts?')) return;

    const { error } = await supabase
      .from('accounts')
      .update({ status: 'resolved' })
      .eq('status', 'paused');

    if (!error) {
      loadSettings();
    }
  }

  return (
    <div className="min-h-screen" style={{ background: 'var(--background)' }}>
      {/* Header */}
      <header style={{ background: 'var(--card-bg)', borderBottom: '1px solid var(--card-border)' }}>
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-4">
              <Link href="/" className="transition-colors" style={{ color: 'var(--muted)' }}>
                &larr; Dashboard
              </Link>
              <h1 className="text-xl font-bold text-white">Settings</h1>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8">
        {loading ? (
          <div className="text-center py-12" style={{ color: 'var(--muted)' }}>Loading...</div>
        ) : (
          <div className="space-y-6">
            {/* Scan Schedule */}
            <div className="rounded-xl p-6" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
              <h2 className="text-lg font-semibold text-white mb-4">Scan Schedule</h2>
              <p className="text-sm mb-4" style={{ color: 'var(--muted)' }}>
                Choose how often to automatically scan your accounts for signals.
                Scans run on the 1st of each period at 9:00 AM UTC.
              </p>

              <div className="grid grid-cols-3 gap-3">
                {[
                  { value: 'weekly', label: 'Weekly', desc: 'Every Monday' },
                  { value: 'biweekly', label: 'Bi-Weekly', desc: 'Every other Monday' },
                  { value: 'monthly', label: 'Monthly', desc: '1st of each month' }
                ].map(option => (
                  <button
                    key={option.value}
                    onClick={() => saveScanFrequency(option.value)}
                    disabled={saving}
                    className="p-4 rounded-lg text-left transition-all"
                    style={{
                      background: scanFrequency === option.value ? 'rgba(124, 58, 237, 0.2)' : 'var(--background)',
                      border: `2px solid ${scanFrequency === option.value ? 'var(--primary)' : 'var(--card-border)'}`
                    }}
                  >
                    <div className="font-medium text-white">{option.label}</div>
                    <div className="text-xs" style={{ color: 'var(--muted)' }}>{option.desc}</div>
                  </button>
                ))}
              </div>

              <div className="mt-4 p-3 rounded-lg" style={{ background: 'rgba(6, 182, 212, 0.1)', border: '1px solid var(--accent)' }}>
                <p className="text-sm" style={{ color: 'var(--accent)' }}>
                  <strong>Note:</strong> With the free Serper.dev tier (2,500 searches/month), monthly scanning
                  is recommended for 250+ accounts. Weekly scanning works best with fewer accounts.
                </p>
              </div>
            </div>

            {/* Account Status */}
            <div className="rounded-xl p-6" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
              <h2 className="text-lg font-semibold text-white mb-4">Account Status</h2>

              <div className="grid grid-cols-3 gap-4 mb-6">
                <div className="p-4 rounded-lg" style={{ background: 'var(--background)' }}>
                  <div className="text-2xl font-bold" style={{ color: 'var(--primary)' }}>{accountStats.total}</div>
                  <div className="text-sm" style={{ color: 'var(--muted)' }}>Total Accounts</div>
                </div>
                <div className="p-4 rounded-lg" style={{ background: 'var(--background)' }}>
                  <div className="text-2xl font-bold" style={{ color: 'var(--success)' }}>{accountStats.active}</div>
                  <div className="text-sm" style={{ color: 'var(--muted)' }}>Active</div>
                </div>
                <div className="p-4 rounded-lg" style={{ background: 'var(--background)' }}>
                  <div className="text-2xl font-bold" style={{ color: 'var(--warning)' }}>{accountStats.paused}</div>
                  <div className="text-sm" style={{ color: 'var(--muted)' }}>Paused</div>
                </div>
              </div>

              <div className="flex gap-3">
                <button
                  onClick={pauseAllAccounts}
                  className="px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                  style={{ background: 'var(--warning)', color: 'black' }}
                >
                  Pause All Accounts
                </button>
                <button
                  onClick={resumeAllAccounts}
                  className="px-4 py-2 rounded-lg text-sm font-medium transition-colors"
                  style={{ background: 'var(--success)', color: 'white' }}
                >
                  Resume All Accounts
                </button>
              </div>
            </div>

            {/* API Usage */}
            <div className="rounded-xl p-6" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
              <h2 className="text-lg font-semibold text-white mb-4">API Usage Info</h2>

              <div className="space-y-3 text-sm" style={{ color: 'var(--foreground)' }}>
                <div className="flex justify-between p-3 rounded-lg" style={{ background: 'var(--background)' }}>
                  <span>Serper.dev Free Tier</span>
                  <span style={{ color: 'var(--accent)' }}>2,500 searches/month</span>
                </div>
                <div className="flex justify-between p-3 rounded-lg" style={{ background: 'var(--background)' }}>
                  <span>Searches per Full Scan</span>
                  <span style={{ color: 'var(--accent)' }}>~{accountStats.active} (1 per active account)</span>
                </div>
                <div className="flex justify-between p-3 rounded-lg" style={{ background: 'var(--background)' }}>
                  <span>Estimated Monthly Scans</span>
                  <span style={{ color: 'var(--success)' }}>
                    {accountStats.active > 0 ? Math.floor(2500 / accountStats.active) : '∞'}
                  </span>
                </div>
              </div>
            </div>

            {/* Danger Zone */}
            <div className="rounded-xl p-6" style={{ background: 'var(--card-bg)', border: '1px solid var(--danger)' }}>
              <h2 className="text-lg font-semibold mb-4" style={{ color: 'var(--danger)' }}>Danger Zone</h2>

              <div className="flex items-center justify-between">
                <div>
                  <div className="font-medium text-white">Clear All Signals</div>
                  <div className="text-sm" style={{ color: 'var(--muted)' }}>
                    Delete all signals from the database. Accounts will be kept.
                  </div>
                </div>
                <button
                  onClick={async () => {
                    if (!confirm('Are you sure? This will delete ALL signals and cannot be undone.')) return;
                    await supabase.from('signals').delete().neq('id', '00000000-0000-0000-0000-000000000000');
                    alert('All signals have been deleted');
                  }}
                  className="px-4 py-2 rounded-lg text-sm font-medium"
                  style={{ background: 'var(--danger)', color: 'white' }}
                >
                  Clear Signals
                </button>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
