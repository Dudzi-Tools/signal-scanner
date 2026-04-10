import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

// Signal sources to search
const SOURCES = [
  { name: 'blog', query: 'blog' },
  { name: 'reddit', query: 'site:reddit.com' },
  { name: 'job_posting', query: 'hiring OR careers OR jobs' },
  { name: 'news', query: 'news OR announcement' },
  { name: 'linkedin', query: 'site:linkedin.com' },
  { name: 'podcast', query: 'podcast OR episode' },
  { name: 'conference', query: 'conference OR summit OR kubecon OR reinvent' },
  { name: 'sec_filing', query: 'site:sec.gov 10-K OR 10-Q' },
];

export async function POST(request: NextRequest) {
  try {
    const { accountId, accountName, sourceType } = await request.json();

    const serperApiKey = process.env.SERPER_API_KEY;

    if (!serperApiKey || serperApiKey === 'your_serper_api_key_here') {
      return NextResponse.json({
        error: 'No Serper API key configured - please add to .env.local'
      }, { status: 400 });
    }

    // Get active keywords
    const { data: keywords } = await supabase
      .from('keywords')
      .select('keyword')
      .eq('is_active', true);

    const keywordString = keywords?.map(k => k.keyword).join(' OR ') || '';

    // Determine which sources to search
    const sourcesToSearch = sourceType
      ? SOURCES.filter(s => s.name === sourceType)
      : SOURCES;

    const signals: Array<{
      account_id: string;
      signal_type: string;
      title: string;
      url: string;
      source: string;
      date_posted: string | null;
    }> = [];

    // Search each source
    for (const source of sourcesToSearch) {
      const searchQuery = `"${accountName}" ${source.query} ${keywordString}`;

      try {
        const response = await fetch('https://google.serper.dev/search', {
          method: 'POST',
          headers: {
            'X-API-KEY': serperApiKey,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            q: searchQuery,
            num: 10,
            tbs: 'qdr:m' // Last month
          })
        });

        if (!response.ok) {
          console.error(`Serper error for ${source.name}: ${response.status}`);
          continue;
        }

        const data = await response.json();
        const results = data.organic || [];

        for (const result of results) {
          // Skip if we already have this URL
          const existingSignal = signals.find(s => s.url === result.link);
          if (existingSignal) continue;

          // Try to parse date from snippet
          let datePosted: string | null = null;
          const dateMatch = result.snippet?.match(/(\w+ \d{1,2}, \d{4})|(\d{1,2}\/\d{1,2}\/\d{4})/);
          if (dateMatch) {
            try {
              const parsed = new Date(dateMatch[0]);
              if (!isNaN(parsed.getTime())) {
                datePosted = parsed.toISOString().split('T')[0];
              }
            } catch {
              // Ignore date parsing errors
            }
          }

          signals.push({
            account_id: accountId,
            signal_type: source.name,
            title: result.title || 'No title',
            url: result.link,
            source: source.name,
            date_posted: datePosted
          });
        }
      } catch (err) {
        console.error(`Error searching ${source.name}:`, err);
      }
    }

    // Check for existing signals to avoid duplicates
    const { data: existingSignals } = await supabase
      .from('signals')
      .select('url')
      .eq('account_id', accountId);

    const existingUrls = new Set(existingSignals?.map(s => s.url) || []);
    const newSignals = signals.filter(s => !existingUrls.has(s.url));

    // Insert new signals
    if (newSignals.length > 0) {
      const { error } = await supabase
        .from('signals')
        .insert(newSignals);

      if (error) {
        console.error('Error inserting signals:', error);
      }
    }

    return NextResponse.json({
      searched: sourcesToSearch.length,
      found: signals.length,
      new: newSignals.length,
      signals: newSignals
    });

  } catch (error) {
    console.error('Scan error:', error);
    return NextResponse.json(
      { error: 'Failed to scan for signals' },
      { status: 500 }
    );
  }
}

// GET endpoint to scan all accounts (for cron job)
export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization');
    const cronSecret = process.env.CRON_SECRET;

    // Verify cron secret if configured
    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const serperApiKey = process.env.SERPER_API_KEY;

    if (!serperApiKey || serperApiKey === 'your_serper_api_key_here') {
      return NextResponse.json({
        error: 'No Serper API key configured'
      }, { status: 400 });
    }

    // Get all accounts
    const { data: accounts, error: accountsError } = await supabase
      .from('accounts')
      .select('id, name')
      .in('tier', ['tier1', 'tier2']); // Only scan tier 1 and 2

    if (accountsError || !accounts) {
      return NextResponse.json({ error: 'Failed to load accounts' }, { status: 500 });
    }

    // Get active keywords
    const { data: keywords } = await supabase
      .from('keywords')
      .select('keyword')
      .eq('is_active', true);

    const keywordString = keywords?.map(k => k.keyword).join(' OR ') || '';

    let totalSignals = 0;

    // Scan each account (one search per account to conserve API calls)
    for (const account of accounts) {
      const searchQuery = `"${account.name}" ${keywordString}`;

      try {
        const response = await fetch('https://google.serper.dev/search', {
          method: 'POST',
          headers: {
            'X-API-KEY': serperApiKey,
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            q: searchQuery,
            num: 10,
            tbs: 'qdr:m' // Last month
          })
        });

        if (!response.ok) continue;

        const data = await response.json();
        const results = data.organic || [];

        // Get existing URLs to avoid duplicates
        const { data: existingSignals } = await supabase
          .from('signals')
          .select('url')
          .eq('account_id', account.id);

        const existingUrls = new Set(existingSignals?.map(s => s.url) || []);

        const newSignals = results
          .filter((r: { link: string }) => !existingUrls.has(r.link))
          .map((result: { title?: string; link: string; snippet?: string }) => {
            // Determine signal type from URL
            let signalType = 'news';
            if (result.link.includes('reddit.com')) signalType = 'reddit';
            else if (result.link.includes('linkedin.com')) signalType = 'linkedin';
            else if (result.link.includes('sec.gov')) signalType = 'sec_filing';
            else if (result.link.includes('job') || result.link.includes('career')) signalType = 'job_posting';

            return {
              account_id: account.id,
              signal_type: signalType,
              title: result.title || 'No title',
              url: result.link,
              source: signalType
            };
          });

        if (newSignals.length > 0) {
          await supabase.from('signals').insert(newSignals);
          totalSignals += newSignals.length;
        }
      } catch (err) {
        console.error(`Error scanning ${account.name}:`, err);
      }
    }

    return NextResponse.json({
      scanned: accounts.length,
      newSignals: totalSignals,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Cron scan error:', error);
    return NextResponse.json(
      { error: 'Failed to run scheduled scan' },
      { status: 500 }
    );
  }
}
