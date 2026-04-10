import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabase = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
);

export async function POST(request: NextRequest) {
  try {
    const { accountId, companyName } = await request.json();

    if (!accountId || !companyName) {
      return NextResponse.json({ error: 'Missing accountId or companyName' }, { status: 400 });
    }

    const serperApiKey = process.env.SERPER_API_KEY;

    if (!serperApiKey || serperApiKey === 'your_serper_api_key_here') {
      await supabase
        .from('accounts')
        .update({ status: 'resolved', updated_at: new Date().toISOString() })
        .eq('id', accountId);

      return NextResponse.json({
        account: { status: 'resolved' },
        message: 'No Serper API key configured - please add to .env.local'
      });
    }

    // Search for company website and info
    const searchQuery = `${companyName} official website`;

    const response = await fetch('https://google.serper.dev/search', {
      method: 'POST',
      headers: {
        'X-API-KEY': serperApiKey,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        q: searchQuery,
        num: 10
      })
    });

    if (!response.ok) {
      throw new Error(`Serper API error: ${response.status}`);
    }

    const data = await response.json();
    const results = data.organic || [];

    let domain: string | null = null;
    let linkedinUrl: string | null = null;
    let hq: string | null = null;

    // Common sites to skip when looking for company domain
    const skipDomains = [
      'linkedin.com', 'wikipedia.org', 'twitter.com', 'facebook.com',
      'crunchbase.com', 'glassdoor.com', 'bloomberg.com', 'reuters.com',
      'youtube.com', 'github.com', 'medium.com', 'forbes.com', 'wsj.com',
      'techcrunch.com', 'businessinsider.com', 'instagram.com', 'tiktok.com',
      'g2.com', 'capterra.com', 'trustradius.com', 'gartner.com', 'yelp.com'
    ];

    // Normalize company name for matching
    const normalizedCompany = companyName.toLowerCase()
      .replace(/[^a-z0-9]/g, '')
      .replace(/inc|llc|ltd|corp|corporation|company|co$/g, '');

    for (const result of results) {
      const link = result.link || '';
      const snippet = result.snippet || '';
      const title = result.title || '';

      // Extract LinkedIn URL
      if (!linkedinUrl && link.includes('linkedin.com/company')) {
        linkedinUrl = link.split('?')[0]; // Remove query params
      }

      // Find company domain - be more lenient
      if (!domain) {
        try {
          const url = new URL(link);
          const hostname = url.hostname.replace('www.', '').toLowerCase();

          // Skip social media and common sites
          const shouldSkip = skipDomains.some(skip => hostname.includes(skip));

          if (!shouldSkip) {
            // Check if this could be the company's domain
            const hostBase = hostname.split('.')[0];

            // Match if:
            // 1. Host contains company name (or vice versa)
            // 2. Title suggests it's the official site
            const nameMatch = hostBase.includes(normalizedCompany) ||
                             normalizedCompany.includes(hostBase) ||
                             hostBase.replace(/[^a-z0-9]/g, '').includes(normalizedCompany.substring(0, 5));

            const titleSuggestsOfficial = title.toLowerCase().includes(companyName.toLowerCase()) ||
                                         title.toLowerCase().includes('official') ||
                                         title.toLowerCase().includes('home');

            if (nameMatch || (titleSuggestsOfficial && results.indexOf(result) < 3)) {
              domain = hostname;
            }
          }
        } catch {
          // Invalid URL, skip
        }
      }

      // Extract headquarters from snippets
      if (!hq) {
        const hqPatterns = [
          /headquartered in ([^.,]+)/i,
          /headquarters[:\s]+([^.,]+)/i,
          /based in ([^.,]+)/i,
          /located in ([^.,]+)/i,
          /([A-Z][a-z]+(?:,\s*[A-Z]{2})?)\s*(?:headquarters|based)/i
        ];

        const textToSearch = snippet + ' ' + title;
        for (const pattern of hqPatterns) {
          const match = textToSearch.match(pattern);
          if (match) {
            hq = match[1].trim().substring(0, 100);
            break;
          }
        }
      }
    }

    // If we still don't have a domain, try the first non-skipped result
    if (!domain && results.length > 0) {
      for (const result of results.slice(0, 3)) {
        try {
          const url = new URL(result.link);
          const hostname = url.hostname.replace('www.', '').toLowerCase();
          const shouldSkip = skipDomains.some(skip => hostname.includes(skip));
          if (!shouldSkip) {
            domain = hostname;
            break;
          }
        } catch {
          continue;
        }
      }
    }

    // Update the account
    const updateData: Record<string, unknown> = {
      status: 'resolved',
      updated_at: new Date().toISOString()
    };

    if (domain) updateData.domain = domain;
    if (linkedinUrl) updateData.linkedin_url = linkedinUrl;
    if (hq) updateData.hq = hq;

    await supabase
      .from('accounts')
      .update(updateData)
      .eq('id', accountId);

    return NextResponse.json({
      account: updateData,
      searchResults: results.length,
      foundDomain: !!domain,
      foundLinkedIn: !!linkedinUrl,
      foundHQ: !!hq
    });

  } catch (error) {
    console.error('Resolution error:', error);
    return NextResponse.json(
      { error: 'Failed to resolve account' },
      { status: 500 }
    );
  }
}
