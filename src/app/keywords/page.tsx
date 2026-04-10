'use client';

import { useEffect, useState } from 'react';
import { supabase, Keyword } from '@/lib/supabase';
import Link from 'next/link';

export default function KeywordsPage() {
  const [keywords, setKeywords] = useState<Keyword[]>([]);
  const [loading, setLoading] = useState(true);
  const [newKeyword, setNewKeyword] = useState('');
  const [adding, setAdding] = useState(false);

  useEffect(() => {
    loadKeywords();
  }, []);

  async function loadKeywords() {
    setLoading(true);
    const { data, error } = await supabase
      .from('keywords')
      .select('*')
      .order('keyword');

    if (error) {
      console.error('Error loading keywords:', error);
    } else {
      setKeywords(data || []);
    }
    setLoading(false);
  }

  async function addKeyword(e: React.FormEvent) {
    e.preventDefault();
    if (!newKeyword.trim()) return;

    setAdding(true);
    const { data, error } = await supabase
      .from('keywords')
      .insert({ keyword: newKeyword.trim() })
      .select()
      .single();

    if (error) {
      if (error.code === '23505') {
        alert('This keyword already exists');
      } else {
        console.error('Error adding keyword:', error);
        alert('Error adding keyword: ' + error.message);
      }
    } else if (data) {
      setKeywords([...keywords, data].sort((a, b) => a.keyword.localeCompare(b.keyword)));
      setNewKeyword('');
    }
    setAdding(false);
  }

  async function toggleKeyword(id: string, currentActive: boolean) {
    const { error } = await supabase
      .from('keywords')
      .update({ is_active: !currentActive })
      .eq('id', id);

    if (error) {
      console.error('Error updating keyword:', error);
    } else {
      setKeywords(keywords.map(k =>
        k.id === id ? { ...k, is_active: !currentActive } : k
      ));
    }
  }

  async function deleteKeyword(id: string) {
    if (!confirm('Are you sure you want to delete this keyword?')) return;

    const { error } = await supabase
      .from('keywords')
      .delete()
      .eq('id', id);

    if (error) {
      console.error('Error deleting keyword:', error);
      alert('Error deleting keyword: ' + error.message);
    } else {
      setKeywords(keywords.filter(k => k.id !== id));
    }
  }

  const activeCount = keywords.filter(k => k.is_active).length;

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
              <h1 className="text-xl font-bold text-white">Keywords</h1>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8">
        {/* Info */}
        <div className="rounded-xl p-4 mb-6" style={{ background: 'rgba(6, 182, 212, 0.1)', border: '1px solid var(--accent)' }}>
          <p className="text-sm" style={{ color: 'var(--accent)' }}>
            Keywords are used when scanning for signals. Only active keywords will be included in searches.
            The scan combines your account name with these keywords to find relevant results.
          </p>
        </div>

        {/* Add Keyword Form */}
        <div className="rounded-xl p-6 mb-6" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
          <h2 className="text-lg font-semibold text-white mb-4">Add Keyword</h2>
          <form onSubmit={addKeyword} className="flex gap-4">
            <input
              type="text"
              value={newKeyword}
              onChange={(e) => setNewKeyword(e.target.value)}
              placeholder="Enter keyword..."
              className="flex-1 px-4 py-2 rounded-lg focus:outline-none focus:ring-2"
              style={{
                background: 'var(--background)',
                border: '1px solid var(--card-border)',
                color: 'var(--foreground)'
              }}
            />
            <button
              type="submit"
              disabled={adding || !newKeyword.trim()}
              className="px-6 py-2 rounded-lg font-medium disabled:opacity-50 transition-colors"
              style={{ background: 'var(--primary)', color: 'white' }}
            >
              {adding ? 'Adding...' : 'Add'}
            </button>
          </form>
        </div>

        {/* Keywords List */}
        <div className="rounded-xl overflow-hidden" style={{ background: 'var(--card-bg)', border: '1px solid var(--card-border)' }}>
          <div className="p-4 flex justify-between items-center" style={{ borderBottom: '1px solid var(--card-border)' }}>
            <h2 className="text-lg font-semibold text-white">
              Keywords ({keywords.length})
            </h2>
            <span className="text-sm" style={{ color: 'var(--success)' }}>
              {activeCount} active
            </span>
          </div>

          {loading ? (
            <div className="p-8 text-center" style={{ color: 'var(--muted)' }}>Loading...</div>
          ) : keywords.length === 0 ? (
            <div className="p-8 text-center" style={{ color: 'var(--muted)' }}>
              No keywords yet. Add one above.
            </div>
          ) : (
            <div>
              {keywords.map(keyword => (
                <div key={keyword.id} className="p-4 flex items-center justify-between"
                  style={{ borderBottom: '1px solid var(--card-border)' }}>
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => toggleKeyword(keyword.id, keyword.is_active)}
                      className="w-12 h-6 rounded-full transition-colors relative"
                      style={{ background: keyword.is_active ? 'var(--success)' : 'var(--card-border)' }}
                    >
                      <div
                        className="w-5 h-5 bg-white rounded-full absolute top-0.5 transition-transform"
                        style={{ left: keyword.is_active ? '26px' : '2px' }}
                      />
                    </button>
                    <span style={{ color: keyword.is_active ? 'var(--foreground)' : 'var(--muted)' }}>
                      {keyword.keyword}
                    </span>
                  </div>
                  <button
                    onClick={() => deleteKeyword(keyword.id)}
                    className="px-3 py-1 text-sm rounded-lg transition-colors"
                    style={{ color: 'var(--danger)' }}
                  >
                    Delete
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
