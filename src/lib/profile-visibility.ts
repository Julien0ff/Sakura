import { mergeVisibility, type Block, type TopList } from '@/core/tracking';
import { supabase } from '@/lib/supabase';

/**
 * Writes part of `profiles.visibility` (blocks or top). Reads the current value first, so saving
 * one part never erases the other. False when it could not be saved.
 */
export async function saveVisibility(userId: string, patch: { blocks?: Block[]; top?: TopList }, extra: { is_public?: boolean } = {}): Promise<boolean> {
  if (!supabase) return false;
  const { data, error } = await supabase.from('profiles').select('visibility').eq('id', userId).single();
  if (error) return false;
  const { error: e } = await supabase
    .from('profiles')
    .update({ ...extra, visibility: mergeVisibility(data.visibility, patch) })
    .eq('id', userId);
  return !e;
}
