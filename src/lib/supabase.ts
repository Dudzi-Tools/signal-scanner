import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

export const supabase = createClient(supabaseUrl, supabaseAnonKey);

// Types for our database tables
export type Account = {
  id: string;
  name: string;
  domain: string | null;
  linkedin_url: string | null;
  hq: string | null;
  tier: string;
  status: string;
  created_at: string;
  updated_at: string;
};

export type Signal = {
  id: string;
  account_id: string;
  date_found: string;
  date_posted: string | null;
  signal_type: string;
  title: string | null;
  url: string | null;
  source: string | null;
  is_manual: boolean;
  is_valuable: boolean;
  created_at: string;
};

export type Keyword = {
  id: string;
  keyword: string;
  is_active: boolean;
  created_at: string;
};

export type Setting = {
  id: string;
  key: string;
  value: string | null;
  created_at: string;
  updated_at: string;
};

export type SearchConfig = {
  id: string;
  name: string;
  description: string | null;
  search_template: string;
  sites: string[];
  keywords: string[];
  is_active: boolean;
  time_filter: string | null; // 'y' = last year, 'm' = last month, 'd' = last day, null = no filter
  created_at: string;
};
