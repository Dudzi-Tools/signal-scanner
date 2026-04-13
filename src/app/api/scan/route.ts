import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

// Build search query from template
function buildQuery(template: string, accountName: string, site: string | null, keywords: string[]): string {
  let query = template;

  // Replace {account} with quoted account name
  query = query.replace('{account}', accountName);

  // Replace {site} with site
  if (site) {
    query = query.replace('{site}', site);
  }

  // Replace {keywords} with OR-joined keywords
  if (keywords.length > 0) {
    const keywordString = keywords.map(k => k.includes(' ') ? `"${k}"` : k).join(' OR ');
    query = query.replace('{keywords}', keywordString);
  } else {
    query = query.replace('{keywords}', '');
  }

  return query.trim();
}

export async function POST(request: NextRequest) {
  try {
    const { accountId, accountName } = await request.json();

    const serperApiKey = process.env.SERPER_API_KEY;

    if (!serperApiKey || serperApiKey === 'your_serper_api_key_here') {
      return NextResponse.json({
        error: 'No Serper API key configured'
      }, { status: 400 });
    }

    // Get active search configs
    const { data: searchConfigs, error: configError } = await supabase
      .from('search_configs')
      .select('*')
      .eq('is_active', true);

    if (configError || !searchConfigs || searchConfigs.length === 0) {
      return NextResponse.json({
        error: 'No active search configurations found. Go to Search Config to set them up.'
      }, { status: 400 });
    }

    const signals: Array<{
      account_id: string;
      signal_type: string;
      title: string;
      url: string;
      source: string;
      date_posted: string | null;
    }> = [];

    let searchesRun = 0;

    // Run each search config
    for (const config of searchConfigs) {
      const sites = config.sites || [];
      const keywords = config.keywords || [];
      const template = config.search_template;

      // If template has {site}, run once per site
      // Otherwise run once with no site
      const sitesToSearch = template.includes('{site}') && sites.length > 0 ? sites : [null];

      for (const site of sitesToSearch) {
        const searchQuery = buildQuery(template, accountName, site, keywords);

        console.log(`[${config.name}] Searching: ${searchQuery}`);

        try {
          // Build request body with optional time filter
          const requestBody: { q: string; num: number; tbs?: string } = {
            q: searchQuery,
            num: 5
          };

          // Add time filter if configured
          // tbs values: qdr:d (day), qdr:w (week), qdr:m (month), qdr:y (year)
          if (config.time_filter) {
            requestBody.tbs = `qdr:${config.time_filter}`;
          }

          const response = await fetch('https://google.serper.dev/search', {
            method: 'POST',
            headers: {
              'X-API-KEY': serperApiKey,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify(requestBody)
          });

          searchesRun++;

          if (!response.ok) {
            console.error(`Serper error for ${config.name}: ${response.status}`);
            continue;
          }

          const data = await response.json();
          const results = data.organic || [];

          for (const result of results) {
            // Skip duplicates within this scan
            if (signals.find(s => s.url === result.link)) continue;

            // Skip social media noise
            const skipDomains = ['facebook.com', 'twitter.com', 'instagram.com', 'pinterest.com', 'tiktok.com'];
            if (skipDomains.some(d => result.link?.includes(d))) continue;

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
                // Ignore
              }
            }

            signals.push({
              account_id: accountId,
              signal_type: config.name.toLowerCase().replace(/\s+/g, '_'),
              title: result.title || 'No title',
              url: result.link,
              source: config.name,
              date_posted: datePosted
            });
          }
        } catch (err) {
          console.error(`Error in ${config.name}:`, err);
        }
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
      searchesRun,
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

// GET endpoint for cron job
export async function GET(request: NextRequest) {
  try {
    const authHeader = request.headers.get('authorization');
    const cronSecret = process.env.CRON_SECRET;

    if (cronSecret && authHeader !== `Bearer ${cronSecret}`) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const serperApiKey = process.env.SERPER_API_KEY;

    if (!serperApiKey || serperApiKey === 'your_serper_api_key_here') {
      return NextResponse.json({ error: 'No Serper API key configured' }, { status: 400 });
    }

    // Get active accounts
    const { data: accounts, error: accountsError } = await supabase
      .from('accounts')
      .select('id, name')
      .in('tier', ['tier1', 'tier2'])
      .neq('status', 'paused');

    if (accountsError || !accounts) {
      return NextResponse.json({ error: 'Failed to load accounts' }, { status: 500 });
    }

    // Get active search configs
    const { data: searchConfigs } = await supabase
      .from('search_configs')
      .select('*')
      .eq('is_active', true);

    if (!searchConfigs || searchConfigs.length === 0) {
      return NextResponse.json({ error: 'No active search configs' }, { status: 400 });
    }

    let totalSignals = 0;
    let totalSearches = 0;

    for (const account of accounts) {
      for (const config of searchConfigs) {
        const sites = config.sites || [];
        const keywords = config.keywords || [];
        const template = config.search_template;

        // For cron, only search first site to conserve API calls
        const site = template.includes('{site}') && sites.length > 0 ? sites[0] : null;
        const searchQuery = buildQuery(template, account.name, site, keywords);

        try {
          const response = await fetch('https://google.serper.dev/search', {
            method: 'POST',
            headers: {
              'X-API-KEY': serperApiKey,
              'Content-Type': 'application/json'
            },
            body: JSON.stringify({
              q: searchQuery,
              num: 5,
              tbs: 'qdr:m'
            })
          });

          totalSearches++;

          if (!response.ok) continue;

          const data = await response.json();
          const results = data.organic || [];

          const { data: existingSignals } = await supabase
            .from('signals')
            .select('url')
            .eq('account_id', account.id);

          const existingUrls = new Set(existingSignals?.map(s => s.url) || []);

          const newSignals = results
            .filter((r: { link: string }) => !existingUrls.has(r.link))
            .map((result: { title?: string; link: string }) => ({
              account_id: account.id,
              signal_type: config.name.toLowerCase().replace(/\s+/g, '_'),
              title: result.title || 'No title',
              url: result.link,
              source: config.name
            }));

          if (newSignals.length > 0) {
            await supabase.from('signals').insert(newSignals);
            totalSignals += newSignals.length;
          }
        } catch (err) {
          console.error(`Error scanning ${account.name}:`, err);
        }
      }
    }

    return NextResponse.json({
      scanned: accounts.length,
      searchesRun: totalSearches,
      newSignals: totalSignals,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    console.error('Cron scan error:', error);
    return NextResponse.json({ error: 'Failed to run scheduled scan' }, { status: 500 });
  }
}
