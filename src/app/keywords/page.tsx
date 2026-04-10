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
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 py-4">
          <div className="flex justify-between items-center">
            <div className="flex items-center gap-4">
              <Link href="/" className="text-gray-500 hover:text-gray-700">
                &larr; Dashboard
              </Link>
              <h1 className="text-2xl font-bold text-gray-900">Keywords</h1>
            </div>
          </div>
        </div>
      </header>

      <main className="max-w-3xl mx-auto px-4 py-8">
        {/* Info */}
        <div className="bg-blue-50 border border-blue-200 rounded-lg p-4 mb-6">
          <p className="text-sm text-blue-800">
            Keywords are used when scanning for signals. Only active keywords will be included in searches.
            The scan combines your account name with these keywords to find relevant results.
          </p>
        </div>

        {/* Add Keyword Form */}
        <div className="bg-white rounded-lg shadow p-6 mb-6">
          <h2 className="text-lg font-semibold mb-4">Add Keyword</h2>
          <form onSubmit={addKeyword} className="flex gap-4">
            <input
              type="text"
              value={newKeyword}
              onChange={(e) => setNewKeyword(e.target.value)}
              placeholder="Enter keyword..."
              className="flex-1 px-4 py-2 border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
            <button
              type="submit"
              disabled={adding || !newKeyword.trim()}
              className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {adding ? 'Adding...' : 'Add'}
            </button>
          </form>
        </div>

        {/* Keywords List */}
        <div className="bg-white rounded-lg shadow">
          <div className="p-4 border-b flex justify-between items-center">
            <h2 className="text-lg font-semibold">
              Keywords ({keywords.length})
            </h2>
            <span className="text-sm text-gray-500">
              {activeCount} active
            </span>
          </div>

          {loading ? (
            <div className="p-8 text-center text-gray-500">Loading...</div>
          ) : keywords.length === 0 ? (
            <div className="p-8 text-center text-gray-500">
              No keywords yet. Add one above.
            </div>
          ) : (
            <div className="divide-y">
              {keywords.map(keyword => (
                <div key={keyword.id} className="p-4 flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <button
                      onClick={() => toggleKeyword(keyword.id, keyword.is_active)}
                      className={`w-10 h-6 rounded-full transition-colors ${
                        keyword.is_active ? 'bg-green-500' : 'bg-gray-300'
                      }`}
                    >
                      <div className={`w-4 h-4 bg-white rounded-full mx-1 transition-transform ${
                        keyword.is_active ? 'translate-x-4' : ''
                      }`} />
                    </button>
                    <span className={keyword.is_active ? 'text-gray-900' : 'text-gray-400'}>
                      {keyword.keyword}
                    </span>
                  </div>
                  <button
                    onClick={() => deleteKeyword(keyword.id)}
                    className="px-3 py-1 text-sm text-red-600 hover:bg-red-50 rounded"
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
