import AppButton from "@/components/AppButton";
import AppText from "@/components/AppText";
import { COLORS, RADIUS, SPACING } from "@/constants/theme";
import { Directory, Friend, Group, emptyDirectory, initials, loadDirectory, newId, saveDirectory } from "@/utils/friend-directory";
import * as Contacts from "expo-contacts/legacy";
import { Contact, ContactField } from "expo-contacts";
import { useFocusEffect } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Alert, Linking, Modal, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

type Editor = { kind: "friend" | "group" | "import"; id?: string };
export default function FriendsScreen() {
  const [directory, setDirectory] = useState<Directory>(emptyDirectory);
  const [account, setAccount] = useState("");
  const [status, setStatus] = useState("Loading friends…");
  const [selected, setSelected] = useState("all");
  const [search, setSearch] = useState("");
  const [editor, setEditor] = useState<Editor | null>(null);
  const [name, setName] = useState("");
  const [chosen, setChosen] = useState<string[]>([]);
  const [imports, setImports] = useState<Friend[]>([]);
  const [importSearch, setImportSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);

  useFocusEffect(useCallback(() => {
    let active = true;
    setAccount(""); setDirectory(emptyDirectory); setSelected("all"); setEditor(null);
    setStatus("Loading friends…");
    loadDirectory().then(({userId, directory}) => {
      if (active) { setAccount(userId); setDirectory(directory); setStatus(""); }
    }).catch(error => { if (active) setStatus(error.message || "Could not load friends."); });
    return () => { active = false; };
  }, []));

  async function persist(next: Directory) {
    if (!account || lock.current) return false;
    lock.current = true; setBusy(true);
    try {
      await saveDirectory(account, next);
      setDirectory(next); setEditor(null); return true;
    } catch {
      Alert.alert("Could not save", "Check your connection and try again."); return false;
    } finally { lock.current = false; setBusy(false); }
  }
  function openFriend(friend?: Friend) {
    setName(friend?.name ?? "");
    setChosen(friend ? directory.groups.filter(g => g.memberIds.includes(friend.id)).map(g => g.id) : selected === "all" ? [] : [selected]);
    setEditor({kind:"friend", id:friend?.id});
  }
  function openGroup(group?: Group) {
    setName(group?.name ?? ""); setChosen(group?.memberIds ?? []);
    setEditor({kind:"group", id:group?.id});
  }
  function toggle(id: string) {
    setChosen(previous => previous.includes(id) ? previous.filter(value => value !== id) : [...previous, id]);
  }
  async function importContacts() {
    if (Platform.OS === "web") { Alert.alert("Phone only", "Use manual entry on the web."); return; }
    if (lock.current) return;
    lock.current = true; setBusy(true);
    try {
      let permission = await Contacts.getPermissionsAsync();
      if (!permission.granted && permission.accessPrivileges !== "limited" && permission.canAskAgain) {
        permission = await Contacts.requestPermissionsAsync();
      }
      if (!permission.granted && permission.accessPrivileges !== "limited") {
        Alert.alert("Contacts permission needed", "Allow contact access in Settings or use manual entry.", [
          {text:"Cancel",style:"cancel"},
          {text:"Open Settings",onPress:()=>void Linking.openSettings()},
        ]);
        return;
      }
      const existing = new Set(directory.friends.map(f => f.sourceId));
      const candidates: Friend[] = [];
      let fetched = 0;
      const limit = 100;
      for (let offset = 0; ; offset += limit) {
        const page = await Contact.getAllDetails([ContactField.FULL_NAME, ContactField.GIVEN_NAME, ContactField.FAMILY_NAME, ContactField.COMPANY], {limit, offset});
        fetched += page.length;
        for (const c of page) {
          const name = c.fullName?.trim() || [c.givenName, c.familyName].filter(Boolean).join(" ").trim() || c.company?.trim() || "";
          if (!c.id || !name || existing.has(c.id)) continue;
          existing.add(c.id);
          candidates.push({id:newId(),sourceId:c.id,name,initial:initials(name)});
        }
        if (page.length < limit) break;
      }
      console.log("Contact import counts:", {fetched, available:candidates.length});
      if (!candidates.length) {
        Alert.alert("No contacts available", fetched ? "Contacts were found, but all are already imported or have no name." : "iOS returned zero contacts. Check the Apple Contacts app and Expo Go contact access.");
        return;
      }
      setImports(candidates.sort((a,b) => a.name.localeCompare(b.name)));
      setImportSearch(""); setChosen([]); setEditor({kind:"import"});
    } catch (error) { console.warn("Contact import failed:", error instanceof Error ? error.name : "Unknown error"); Alert.alert("Could not import contacts", "The phone contact API failed. Restart Expo Go and try again, or use manual entry."); }
    finally { lock.current = false; setBusy(false); }
  }
  async function submit() {
    if (!editor || busy) return;
    const clean = name.trim();
    if (editor.kind === "import") {
      const added = imports.filter(f => chosen.includes(f.id));
      if (!added.length) { Alert.alert("Choose at least one contact"); return; }
      await persist({friends:[...directory.friends,...added], groups:directory.groups.map(g => g.id === selected ? {...g,memberIds:[...g.memberIds,...added.map(f=>f.id)]} : g)});
      return;
    }
    if (!clean) { Alert.alert("Enter a name"); return; }
    if (editor.kind === "group") {
      if (clean.toLowerCase() === "all friends" || directory.groups.some(g => g.id !== editor.id && g.name.toLowerCase() === clean.toLowerCase())) { Alert.alert("Choose a different group name"); return; }
      const group = {id:editor.id ?? newId(),name:clean,memberIds:chosen};
      if (await persist({...directory,groups:[...directory.groups.filter(g=>g.id!==group.id),group]})) setSelected(group.id);
    } else {
      const old = directory.friends.find(f=>f.id===editor.id);
      const friend = {...old,id:old?.id ?? newId(),name:clean,initial:initials(clean)};
      await persist({friends:[...directory.friends.filter(f=>f.id!==friend.id),friend],groups:directory.groups.map(g=>({...g,memberIds:[...g.memberIds.filter(id=>id!==friend.id),...(chosen.includes(g.id)?[friend.id]:[])]}))});
    }
  }
  function removeFriend(friend: Friend) {
    Alert.alert("Delete "+friend.name+"?", "Existing saved bills are not deleted.", [{text:"Cancel",style:"cancel"},{text:"Delete",style:"destructive",onPress:()=>void persist({friends:directory.friends.filter(f=>f.id!==friend.id),groups:directory.groups.map(g=>({...g,memberIds:g.memberIds.filter(id=>id!==friend.id)}))})}]);
  }
  const group = directory.groups.find(g=>g.id===selected);
  const visible = directory.friends.filter(f=>(!group || group.memberIds.includes(f.id)) && f.name.toLowerCase().includes(search.toLowerCase().trim())).sort((a,b)=>a.name.localeCompare(b.name));
  const choices = editor?.kind==="import" ? imports.filter(f=>f.name.toLowerCase().includes(importSearch.toLowerCase())) : editor?.kind==="group" ? directory.friends : directory.groups;
  return (
    <SafeAreaView style={styles.container}>
      <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
        <AppText variant="title">Friends</AppText>
        <AppText variant="caption">Manage your contacts and organize them into groups.</AppText>
        {status ? <AppText variant="body">{status}</AppText> : null}
        {account ? <>
          <View style={styles.actions} pointerEvents={busy?"none":"auto"}>
            <AppButton title="+ Import Contacts" onPress={()=>void importContacts()} variant="primary"/>
            <AppButton title="+ Manual Entry" onPress={()=>openFriend()} variant="outline"/>
          </View>
          <View style={styles.divider}/>
          <View style={styles.row}><AppText variant="heading">Groups</AppText>
            <Pressable accessibilityRole="button" accessibilityLabel="Create group" disabled={busy} onPress={()=>openGroup()} style={styles.plus}><AppText style={styles.plusText}>+</AppText></Pressable>
          </View>
          <View style={styles.tabs}><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabContent}>
            {[{id:"all",name:"All Friends"},...directory.groups].map(g=><Pressable key={g.id} accessibilityRole="tab" accessibilityState={{selected:selected===g.id}} onPress={()=>setSelected(g.id)} style={[styles.tab,selected===g.id&&styles.active]}><AppText style={selected===g.id?styles.activeText:styles.tabText}>{g.name}</AppText></Pressable>)}
          </ScrollView></View>
          <View style={styles.divider}/>
          <View style={styles.row}><AppText variant="heading">{group?.name ?? "All Friends"}</AppText><AppText variant="caption">{visible.length} contacts</AppText></View>
          {group ? <View style={styles.row}><AppButton title="Edit group" variant="outline" onPress={()=>openGroup(group)}/><Pressable accessibilityRole="button" onPress={()=>Alert.alert("Delete group?", "Your friends will remain in All Friends.",[{text:"Cancel",style:"cancel"},{text:"Delete",style:"destructive",onPress:async()=>{if(await persist({...directory,groups:directory.groups.filter(g=>g.id!==group.id)}))setSelected("all");}}])}><AppText style={styles.danger}>Delete group</AppText></Pressable></View>:null}
          <TextInput accessibilityLabel="Search friends" placeholder="Search friends" value={search} onChangeText={setSearch} style={styles.input}/>
          {visible.length===0?<View style={styles.card}><AppText variant="caption">{search?"No matching contacts.":group?"No members yet. Edit this group to add friends.":"No friends yet. Import contacts or add one manually."}</AppText></View>:null}
          {visible.map(friend=><View key={friend.id} style={[styles.card,styles.row]}>
            <View style={styles.avatar}><AppText style={styles.avatarText}>{friend.initial}</AppText></View>
            <View style={styles.person}><AppText style={styles.name}>{friend.name}</AppText><AppText variant="caption">{directory.groups.filter(g=>g.memberIds.includes(friend.id)).map(g=>g.name).join(" · ")||"Friend"}</AppText></View>
            <Pressable accessibilityRole="button" accessibilityLabel={"Options for "+friend.name} disabled={busy} style={styles.more} onPress={()=>Alert.alert(friend.name,"",[{text:"Edit / groups",onPress:()=>openFriend(friend)},{text:"Delete",style:"destructive",onPress:()=>removeFriend(friend)},{text:"Cancel",style:"cancel"}])}><AppText style={styles.plusText}>⋮</AppText></Pressable>
          </View>)}
        </>:null}
      </ScrollView>
      <Modal visible={!!editor} animationType="slide" onRequestClose={()=>{if(!busy)setEditor(null)}}>
        <SafeAreaView style={styles.container}>
          <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
            <AppText variant="title">{editor?.kind==="import"?"Import contacts":editor?.kind==="group"?(editor.id?"Edit group":"New group"):(editor?.id?"Edit friend":"Add friend")}</AppText>
            {editor?.kind==="import"?<><AppText variant="caption">Only selected contact names are saved.</AppText><TextInput style={styles.input} placeholder="Search phone contacts" value={importSearch} onChangeText={setImportSearch}/></>:<TextInput accessibilityLabel="Name" style={styles.input} placeholder={editor?.kind==="group"?"Group name":"Full name"} value={name} onChangeText={setName} maxLength={100}/>}
            <AppText variant="heading">{editor?.kind==="friend"?"Groups":editor?.kind==="group"?"Select members":"Select contacts"}</AppText>
            {choices.length===0?<AppText variant="caption">No available entries.</AppText>:null}
            {choices.map(item=><Pressable key={item.id} accessibilityRole="checkbox" accessibilityState={{checked:chosen.includes(item.id)}} onPress={()=>toggle(item.id)} style={[styles.card,styles.row,chosen.includes(item.id)&&styles.selectedCard]}><AppText style={styles.person}>{item.name}</AppText><AppText style={styles.avatarText}>{chosen.includes(item.id)?"✓":"○"}</AppText></Pressable>)}
            <View pointerEvents={busy?"none":"auto"} style={styles.actions}><AppButton title={busy?"Saving…":editor?.kind==="import"?"Import ("+chosen.length+")":"Save"} onPress={()=>void submit()}/><AppButton title="Cancel" variant="outline" onPress={()=>setEditor(null)}/></View>
          </ScrollView>
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}
const styles=StyleSheet.create({
  container:{flex:1,backgroundColor:COLORS.background},
  content:{padding:SPACING.lg,gap:SPACING.md,paddingBottom:40},
  actions:{gap:SPACING.sm,marginVertical:SPACING.sm},
  divider:{height:1.5,backgroundColor:COLORS.secondary},
  row:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:SPACING.sm},
  tabs:{borderWidth:1,borderColor:COLORS.border,borderRadius:RADIUS.md,backgroundColor:COLORS.surface},
  tabContent:{padding:SPACING.sm,gap:SPACING.sm},
  tab:{borderWidth:1,borderColor:COLORS.border,borderRadius:RADIUS.sm,padding:12,backgroundColor:COLORS.white},
  active:{backgroundColor:COLORS.primary,borderColor:COLORS.primary},
  activeText:{color:COLORS.white,fontWeight:"600"},
  tabText:{color:COLORS.primaryDark,fontWeight:"600"},
  plus:{width:44,height:44,borderWidth:1,borderColor:COLORS.primary,borderRadius:RADIUS.md,alignItems:"center",justifyContent:"center"},
  plusText:{fontSize:24,color:COLORS.primary,fontWeight:"600"},
  card:{borderWidth:1,borderColor:COLORS.border,borderRadius:RADIUS.lg,padding:SPACING.md,backgroundColor:COLORS.white},
  selectedCard:{borderColor:COLORS.primary,backgroundColor:COLORS.surface},
  avatar:{width:48,height:48,borderRadius:24,backgroundColor:COLORS.secondary,alignItems:"center",justifyContent:"center"},
  avatarText:{color:COLORS.primaryDark,fontWeight:"700",fontSize:18},
  person:{flex:1,gap:4},
  name:{fontWeight:"700",fontSize:17,color:COLORS.primaryDark},
  more:{minWidth:44,minHeight:44,alignItems:"center",justifyContent:"center"},
  input:{borderWidth:1,borderColor:COLORS.border,borderRadius:RADIUS.md,padding:14,fontSize:16,color:COLORS.text,backgroundColor:COLORS.white},
  danger:{color:COLORS.danger,fontWeight:"600"},
});
