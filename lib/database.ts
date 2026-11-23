import { supabase } from "@/lib/supabase";

export async function addFriend(name: string) {
  const {
    data: { user },
    error: authError,
  } = await supabase.auth.getUser();

  if (authError || !user) {
    throw new Error("Please log in first");
  }

  const { data, error } = await supabase
    .from("friends")
    .insert({
      owner_id: user.id,
      name: name.trim(),
    })
    .select()
    .single();

  if (error) throw error;

  return data;
}

export async function getFriends() {
  const { data, error } = await supabase
    .from("friends")
    .select("id, name")
    .order("name");

  if (error) throw error;

  return data;
}
