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
      // No API key - just mark as resolved with empty data
      await supabase
        .from('accounts')
        .update({ status: 'resolved', updated_at: new Date().toISOString() })
        .eq('id', accountId);

      return NextResponse.json({
        account: { status: 'resolved' },
        message: 'No Serper API key configured - please add to .env.local'
      });
    }

    // Search for company info using Serper
    const searchQuery = `${companyName} company website linkedin headquarters`;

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

    // Extract company info from search results
    let domain: string | null = null;
    let linkedinUrl: string | null = null;
    let hq: string | null = null;

    for (const result of results) {
      const link = result.link || '';
      const snippet = result.snippet || '';
      const title = result.title || '';

      // Find LinkedIn URL
      if (!linkedinUrl && link.includes('linkedin.com/company')) {
        linkedinUrl = link;
      }

      // Find company domain (skip social media and common sites)
      if (!domain && !link.includes('linkedin.com') && !link.includes('wikipedia.org') &&
          !link.includes('twitter.com') && !link.includes('facebook.com') &&
          !link.includes('crunchbase.com') && !link.includes('glassdoor.com')) {
        try {
          const url = new URL(link);
          // Check if the domain might be the company's
          const hostParts = url.hostname.replace('www.', '').split('.');
          const companyLower = companyName.toLowerCase().replace(/[^a-z0-9]/g, '');
          const hostLower = hostParts[0].toLowerCase();

          if (hostLower.includes(companyLower) || companyLower.includes(hostLower)) {
            domain = url.hostname.replace('www.', '');
          }
        } catch {
          // Invalid URL, skip
        }
      }

      // Try to find headquarters from snippet
      if (!hq) {
        const hqPatterns = [
          /headquartered in ([^.]+)/i,
          /headquarters:?\s*([^.]+)/i,
          /based in ([^.]+)/i,
          /located in ([^.]+)/i
        ];

        for (const pattern of hqPatterns) {
          const match = snippet.match(pattern) || title.match(pattern);
          if (match) {
            hq = match[1].trim().substring(0, 100); // Limit length
            break;
          }
        }
      }
    }

    // Update the account in database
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
      searchResults: results.length
    });

  } catch (error) {
    console.error('Resolution error:', error);
    return NextResponse.json(
      { error: 'Failed to resolve account' },
      { status: 500 }
    );
  }
}
