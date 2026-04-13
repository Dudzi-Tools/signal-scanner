'use client';

import { useEffect, useState } from 'react';
import { supabase, SearchConfig } from '@/lib/supabase';
import Link from 'next/link';

export default function SearchConfigPage() {
  const [configs, setConfigs] = useState<SearchConfig[]>([]);
  const [loading, setLoading] = useState(true);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<SearchConfig>>({});
  const [isAdding, setIsAdding] = useState(false);

  useEffect(() => {
    loadConfigs();
  }, []);

  async function loadConfigs() {
    setLoading(true);
    const { data, error } = await supabase
      .from('search_configs')
      .select('*')
      .order('name');

    if (error) {
      console.error('Error loading configs:', error);
    } else {
      setConfigs(data || []);
    }
    setLoading(false);
  }

  async function toggleActive(id: string, currentActive: boolean) {
    const { error } = await supabase
      .from('search_configs')
      .update({ is_active: !currentActive })
      .eq('id', id);

    if (!error) {
      setConfigs(configs.map(c =>
        c.id === id ? { ...c, is_active: !currentActive } : c
      ));
    }
  }

  function startEdit(config: SearchConfig) {
    setEditingId(config.id);
    setEditForm({
      name: config.name,
      description: config.description || '',
      search_template: config.search_template,
      sites: config.sites,
      keywords: config.keywords,
      time_filter: config.time_filter,
    });
    setIsAdding(false);
  }

  function startAdd() {
    setIsAdding(true);
    setEditingId(null);
    setEditForm({
      name: '',
      description: '',
      search_template: 'site:{site} "{account}"',
      sites: [],
      keywords: [],
      time_filter: 'y', // Default to last year
    });
  }

  async function saveConfig() {
    if (!editForm.name || !editForm.search_template) {
      alert('Name and search template are required');
      return;
    }

    if (isAdding) {
      const { data, error } = await supabase
        .from('search_configs')
        .insert({
          name: editForm.name,
          description: editForm.description,
          search_template: editForm.search_template,
          sites: editForm.sites || [],
          keywords: editForm.keywords || [],
          time_filter: editForm.time_filter || null,
        })
        .select()
        .single();

      if (error) {
        alert('Error creating config: ' + error.message);
      } else if (data) {
        setConfigs([...configs, data].sort((a, b) => a.name.localeCompare(b.name)));
        setIsAdding(false);
        setEditForm({});
      }
    } else if (editingId) {
      const { error } = await supabase
        .from('search_configs')
        .update({
          name: editForm.name,
          description: editForm.description,
          search_template: editForm.search_template,
          sites: editForm.sites || [],
          keywords: editForm.keywords || [],
          time_filter: editForm.time_filter || null,
        })
        .eq('id', editingId);

      if (error) {
        alert('Error updating config: ' + error.message);
      } else {
        setConfigs(configs.map(c =>
          c.id === editingId ? { ...c, ...editForm } as SearchConfig : c
        ));
        setEditingId(null);
        setEditForm({});
      }
    }
  }

  async function deleteConfig(id: string) {
    if (!confirm('Delete this search configuration?')) return;

    const { error } = await supabase
      .from('search_configs')
      .delete()
      .eq('id', id);

    if (!error) {
      setConfigs(configs.filter(c => c.id !== id));
    }
  }

  function updateSites(value: string) {
    const sites = value.split('\n').map(s => s.trim()).filter(s => s);
    setEditForm({ ...editForm, sites });
  }

  function updateKeywords(value: string) {
    const keywords = value.split('\n').map(k => k.trim()).filter(k => k);
    setEditForm({ ...editForm, keywords });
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
              <h1 className="text-xl font-bold text-white">Search Configuration</h1>
            </div>
            <button
              onClick={startAdd}
              className="px-4 py-2 rounded-lg text-sm font-medium"
              style={{ background: 'var(--primary)', color: 'white' }}
            >
              + Add Search Type
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-4 py-8">
        {/* Info */}
        <div className="rounded-xl p-4 mb-6" style={{ background: 'rgba(6, 182, 212, 0.1)', border: '1px solid var(--accent)' }}>
          <p className="text-sm" style={{ color: 'var(--accent)' }}>
            <strong>How it works:</strong> Each search config defines a type of signal to find.
            When you scan an account, we run each active config and search the specified sites for mentions of the account.
          </p>
          <p className="text-sm mt-2" style={{ color: 'var(--accent)' }}>
            <strong>Templates:</strong> Use <code>{'{account}'}</code> for the company name, <code>{'{site}'}</code> for each site, <code>{'{keywords}'}</code> for keywords joined with OR.
          </p>
        </div>

        {/* Add/Edit Form */}
        {(isAdding || editingId) && (
          <div className="rounded-xl p-6 mb-6" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
            <h2 className="text-lg font-semibold text-white mb-4">
              {isAdding ? 'Add Search Type' : 'Edit Search Type'}
            </h2>
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-white mb-1">Name</label>
                  <input
                    type="text"
                    value={editForm.name || ''}
                    onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                    placeholder="e.g., Competitor Customers"
                    className="w-full px-3 py-2 rounded-lg"
                    style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-white mb-1">Description</label>
                  <input
                    type="text"
                    value={editForm.description || ''}
                    onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                    placeholder="What does this search find?"
                    className="w-full px-3 py-2 rounded-lg"
                    style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-white mb-1">Search Template</label>
                <input
                  type="text"
                  value={editForm.search_template || ''}
                  onChange={(e) => setEditForm({ ...editForm, search_template: e.target.value })}
                  placeholder='e.g., site:{site} "{account}" {keywords}'
                  className="w-full px-3 py-2 rounded-lg font-mono text-sm"
                  style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
                />
                <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
                  Variables: {'{account}'} = company name, {'{site}'} = each site (runs once per site), {'{keywords}'} = keywords joined with OR
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-white mb-1">Time Filter</label>
                <select
                  value={editForm.time_filter || ''}
                  onChange={(e) => setEditForm({ ...editForm, time_filter: e.target.value || null })}
                  className="w-full px-3 py-2 rounded-lg"
                  style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
                >
                  <option value="">No filter (all time)</option>
                  <option value="d">Last 24 hours</option>
                  <option value="w">Last week</option>
                  <option value="m">Last month</option>
                  <option value="y">Last year</option>
                </select>
                <p className="text-xs mt-1" style={{ color: 'var(--muted)' }}>
                  Restrict results to recent content. Use "No filter" for things like case studies where older is fine.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-white mb-1">Sites (one per line)</label>
                  <textarea
                    value={(editForm.sites || []).join('\n')}
                    onChange={(e) => updateSites(e.target.value)}
                    placeholder="splunk.com&#10;datadoghq.com&#10;elastic.co"
                    rows={5}
                    className="w-full px-3 py-2 rounded-lg font-mono text-sm"
                    style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-white mb-1">Keywords (one per line)</label>
                  <textarea
                    value={(editForm.keywords || []).join('\n')}
                    onChange={(e) => updateKeywords(e.target.value)}
                    placeholder="case study&#10;customer story&#10;customer"
                    rows={5}
                    className="w-full px-3 py-2 rounded-lg font-mono text-sm"
                    style={{ background: 'var(--background)', border: '1px solid var(--card-border)', color: 'var(--foreground)' }}
                  />
                </div>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={saveConfig}
                  className="px-4 py-2 rounded-lg text-sm font-medium"
                  style={{ background: 'var(--success)', color: 'white' }}
                >
                  Save
                </button>
                <button
                  onClick={() => { setEditingId(null); setIsAdding(false); setEditForm({}); }}
                  className="px-4 py-2 rounded-lg text-sm font-medium"
                  style={{ background: 'var(--card-border)', color: 'var(--foreground)' }}
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Configs List */}
        <div className="rounded-xl overflow-hidden" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
          <div className="p-4" style={{ borderBottom: '1px solid var(--card-border)' }}>
            <h2 className="text-lg font-semibold text-white">
              Search Types ({configs.filter(c => c.is_active).length} active)
            </h2>
          </div>

          {loading ? (
            <div className="p-8 text-center" style={{ color: 'var(--muted)' }}>Loading...</div>
          ) : configs.length === 0 ? (
            <div className="p-8 text-center" style={{ color: 'var(--muted)' }}>
              No search configurations yet. Add one above.
            </div>
          ) : (
            <div>
              {configs.map(config => (
                <div key={config.id} className="p-4" style={{ borderBottom: '1px solid var(--card-border)' }}>
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <button
                        onClick={() => toggleActive(config.id, config.is_active)}
                        className="mt-1 w-10 h-5 rounded-full transition-colors relative shrink-0"
                        style={{ background: config.is_active ? 'var(--success)' : 'var(--card-border)' }}
                      >
                        <div
                          className="w-4 h-4 bg-white rounded-full absolute top-0.5 transition-transform"
                          style={{ left: config.is_active ? '22px' : '2px' }}
                        />
                      </button>
                      <div className="flex-1">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-white">{config.name}</span>
                          {!config.is_active && (
                            <span className="text-xs px-2 py-0.5 rounded" style={{ background: 'var(--card-border)', color: 'var(--muted)' }}>
                              Disabled
                            </span>
                          )}
                        </div>
                        {config.description && (
                          <p className="text-sm mt-1" style={{ color: 'var(--muted)' }}>{config.description}</p>
                        )}
                        <div className="mt-2 text-xs font-mono p-2 rounded" style={{ background: 'var(--background)', color: 'var(--accent)' }}>
                          {config.search_template}
                        </div>
                        <div className="mt-2 flex gap-4 text-xs" style={{ color: 'var(--muted)' }}>
                          <span>{config.sites.length} sites</span>
                          <span>{config.keywords.length} keywords</span>
                          <span>
                            {config.time_filter === 'd' ? 'Last 24h' :
                             config.time_filter === 'w' ? 'Last week' :
                             config.time_filter === 'm' ? 'Last month' :
                             config.time_filter === 'y' ? 'Last year' : 'All time'}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="flex gap-2 shrink-0">
                      <button
                        onClick={() => startEdit(config)}
                        className="px-3 py-1 text-sm rounded-lg"
                        style={{ background: 'var(--card-border)', color: 'var(--foreground)' }}
                      >
                        Edit
                      </button>
                      <button
                        onClick={() => deleteConfig(config.id)}
                        className="px-3 py-1 text-sm rounded-lg"
                        style={{ background: 'rgba(239, 68, 68, 0.2)', color: 'var(--danger)' }}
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
      </main>
    </div>
  );
}
