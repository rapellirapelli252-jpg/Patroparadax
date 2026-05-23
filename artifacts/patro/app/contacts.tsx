import * as Contacts from "expo-contacts";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  callContact,
  messageContact,
  requestContactsPermission,
} from "@/utils/contactsHelper";

interface ContactItem {
  id: string;
  name: string;
  phone: string;
  initials: string;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return name.slice(0, 2).toUpperCase();
}

const AVATAR_COLORS = [
  "#1a3a5c", "#1a3a2a", "#3a1a3a", "#3a2a1a", "#1a2a3a",
  "#2a1a3a", "#3a1a1a", "#1a3a3a",
];

function avatarColor(name: string): string {
  let hash = 0;
  for (let i = 0; i < name.length; i++) hash = name.charCodeAt(i) + ((hash << 5) - hash);
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

export default function ContactsScreen() {
  const insets = useSafeAreaInsets();
  const [contacts, setContacts] = useState<ContactItem[]>([]);
  const [filtered, setFiltered] = useState<ContactItem[]>([]);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [permissionDenied, setPermissionDenied] = useState(false);

  const topInset = Platform.OS === "web" ? 67 : insets.top;
  const bottomInset = Platform.OS === "web" ? 34 : insets.bottom;

  useEffect(() => {
    loadContacts();
  }, []);

  useEffect(() => {
    if (!search.trim()) {
      setFiltered(contacts);
    } else {
      const q = search.toLowerCase();
      setFiltered(contacts.filter((c) => c.name.toLowerCase().includes(q) || c.phone.includes(q)));
    }
  }, [search, contacts]);

  const loadContacts = async () => {
    if (Platform.OS === "web") {
      setLoading(false);
      setPermissionDenied(true);
      return;
    }
    const granted = await requestContactsPermission();
    if (!granted) {
      setPermissionDenied(true);
      setLoading(false);
      return;
    }
    try {
      const { data } = await Contacts.getContactsAsync({
        fields: [Contacts.Fields.Name, Contacts.Fields.PhoneNumbers],
        sort: Contacts.SortTypes.FirstName,
      });
      const items: ContactItem[] = [];
      for (const c of data) {
        if (!c.name || !c.phoneNumbers?.length) continue;
        const phone = c.phoneNumbers[0]?.number ?? "";
        if (!phone) continue;
        items.push({
          id: c.id ?? c.name + phone,
          name: c.name,
          phone: phone.replace(/\s/g, ""),
          initials: getInitials(c.name),
        });
      }
      setContacts(items);
      setFiltered(items);
    } catch {
      setPermissionDenied(true);
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <View style={[styles.header, { paddingTop: topInset + 8 }]}>
        <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
          <Ionicons name="chevron-back" size={24} color="#5a7080" />
        </TouchableOpacity>
        <Text style={styles.title}>Contacts</Text>
        <View style={{ width: 40 }} />
      </View>

      {!permissionDenied && (
        <View style={styles.searchRow}>
          <Ionicons name="search" size={16} color="#3a5565" />
          <TextInput
            style={styles.searchInput}
            value={search}
            onChangeText={setSearch}
            placeholder="Search contacts..."
            placeholderTextColor="#2a4050"
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch("")}>
              <Ionicons name="close-circle" size={16} color="#3a5565" />
            </TouchableOpacity>
          )}
        </View>
      )}

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator color="#00d4ff" />
        </View>
      ) : permissionDenied ? (
        <View style={styles.center}>
          <Ionicons name="lock-closed-outline" size={40} color="#1a3040" />
          <Text style={styles.permText}>Contacts access needed</Text>
          <Text style={styles.permSub}>
            Allow Patro to access contacts so it can call and message people by name
          </Text>
          <TouchableOpacity
            style={styles.grantBtn}
            onPress={async () => {
              setLoading(true);
              setPermissionDenied(false);
              await loadContacts();
            }}
          >
            <Text style={styles.grantBtnText}>Grant Access</Text>
          </TouchableOpacity>
        </View>
      ) : filtered.length === 0 ? (
        <View style={styles.center}>
          <Ionicons name="people-outline" size={40} color="#1a3040" />
          <Text style={styles.permText}>No contacts found</Text>
        </View>
      ) : (
        <FlatList
          data={filtered}
          keyExtractor={(c) => c.id}
          contentContainerStyle={{ paddingBottom: bottomInset + 20 }}
          renderItem={({ item }) => (
            <View style={styles.contactRow}>
              <View style={[styles.avatar, { backgroundColor: avatarColor(item.name) }]}>
                <Text style={styles.avatarText}>{item.initials}</Text>
              </View>
              <View style={styles.contactInfo}>
                <Text style={styles.contactName}>{item.name}</Text>
                <Text style={styles.contactPhone}>{item.phone}</Text>
              </View>
              <TouchableOpacity
                style={styles.actionBtn}
                onPress={() => callContact(item)}
              >
                <Ionicons name="call-outline" size={20} color="#00d4ff" />
              </TouchableOpacity>
              <TouchableOpacity
                style={styles.actionBtn}
                onPress={() => messageContact(item)}
              >
                <Ionicons name="chatbubble-outline" size={20} color="#00e5a0" />
              </TouchableOpacity>
            </View>
          )}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
        />
      )}

      {!permissionDenied && !loading && contacts.length > 0 && (
        <View style={styles.voiceHint}>
          <Ionicons name="mic-outline" size={14} color="#3a5565" />
          <Text style={styles.hintText}>
            Say "Call [name]" or "Message [name]" to Patro
          </Text>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: "#050a0f" },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingBottom: 12,
  },
  backBtn: { width: 40, height: 40, alignItems: "center", justifyContent: "center" },
  title: {
    fontSize: 17,
    fontFamily: "Inter_600SemiBold",
    color: "#c0d8e8",
    letterSpacing: 0.5,
  },
  searchRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginHorizontal: 16,
    marginBottom: 12,
    backgroundColor: "#0d1821",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#1a2a3a",
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  searchInput: {
    flex: 1,
    color: "#c0d8e8",
    fontSize: 15,
    fontFamily: "Inter_400Regular",
    paddingVertical: 2,
  },
  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    paddingHorizontal: 40,
  },
  permText: {
    fontSize: 16,
    fontFamily: "Inter_600SemiBold",
    color: "#5a7080",
  },
  permSub: {
    fontSize: 14,
    color: "#3a5565",
    fontFamily: "Inter_400Regular",
    textAlign: "center",
    lineHeight: 20,
  },
  grantBtn: {
    marginTop: 8,
    backgroundColor: "#00d4ff",
    borderRadius: 12,
    paddingHorizontal: 24,
    paddingVertical: 12,
  },
  grantBtnText: {
    color: "#000000",
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
  },
  contactRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  avatar: {
    width: 42,
    height: 42,
    borderRadius: 21,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  avatarText: {
    fontSize: 15,
    fontFamily: "Inter_600SemiBold",
    color: "#c0d8e8",
  },
  contactInfo: { flex: 1 },
  contactName: {
    fontSize: 15,
    fontFamily: "Inter_500Medium",
    color: "#c0d8e8",
  },
  contactPhone: {
    fontSize: 12,
    color: "#3a5565",
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  actionBtn: {
    width: 40,
    height: 40,
    alignItems: "center",
    justifyContent: "center",
    marginLeft: 4,
  },
  separator: {
    height: 1,
    backgroundColor: "#0a1520",
    marginLeft: 70,
  },
  voiceHint: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderTopWidth: 1,
    borderTopColor: "#0d1821",
  },
  hintText: {
    fontSize: 12,
    color: "#3a5565",
    fontFamily: "Inter_400Regular",
  },
});
