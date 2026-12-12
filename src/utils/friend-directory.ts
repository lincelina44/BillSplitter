import { supabase } from "../../lib/supabase";
import { friends as legacyFriends } from "@/data/friends-list";

export type Friend = { id: string; name: string; initial: string; sourceId?: string };
export type Group = { id: string; name: string; memberIds: string[] };
export type Directory = { friends: Friend[]; groups: Group[] };
export const emptyDirectory: Directory = { friends: [], groups: [] };
export const self = { id: "1", name: "Me", initial: "M" };
export function initials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map(word => word.charAt(0)).join("").toUpperCase();
}
export function newId() {
  return Date.now().toString(36) + "-" + Math.random().toString(36).slice(2) + "-" + Math.random().toString(36).slice(2);
}
export async function loadDirectory() {
  const { data: auth, error: authError } = await supabase.auth.getUser();
  if (authError || !auth.user) throw new Error("Sign in to manage friends.");
  const { data, error } = await supabase.from("friend_directories").select("directory").eq("user_id", auth.user.id).maybeSingle();
  if (error) throw error;
  // Preserve existing participant IDs for historical balances.
  const directory: Directory = data?.directory ?? { friends: legacyFriends.filter(f => f.id !== self.id), groups: [] };
  return { userId: auth.user.id, directory };
}
export async function saveDirectory(userId: string, directory: Directory) {
  const { error } = await supabase.from("friend_directories").upsert({ user_id: userId, directory });
  if (error) throw error;
}
