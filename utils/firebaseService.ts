import {
  collection,
  addDoc,
  query,
  where,
  getDocs,
  orderBy,
  limit,
  serverTimestamp,
} from "firebase/firestore";
import { isMockEnvironment } from "../config/appEnvironment";
import { getProductionDb } from "../config/firebase";
import { type ProgressEntry } from "./progressStorage";
import { pickWhitelistedProgressEntry } from "./profileFields";

/**
 * Sync progress entry to Firestore
 * @param {string} userId - Current user ID
 * @param {Object} entry - Progress entry data
 * @returns {Promise<string>} Created document ID
 */
export const syncProgressToCloud = async (
  userId: string,
  entry: Record<string, any>,
) => {
  if (isMockEnvironment || !userId || !entry) return null;

  const safeEntry = pickWhitelistedProgressEntry(entry);
  if (!safeEntry) return null;

  try {
    const historyRef = collection(getProductionDb(), "users", userId, "history");
    const docRef = await addDoc(historyRef, {
      ...safeEntry,
      userId,
      cloudTimestamp: serverTimestamp(),
      synced: true,
    });
    return docRef.id;
  } catch (error) {
    console.error("Error syncing to cloud:", error);
    return null;
  }
};

/**
 * Fetch progress history from Firestore
 * @param {string} userId - Current user ID
 * @param {number} maxEntries - Max entries to fetch
 * @returns {Promise<Array>} Array of progress entries
 */
export const fetchCloudHistory = async (
  userId: string,
  maxEntries: number = 50,
): Promise<ProgressEntry[]> => {
  if (isMockEnvironment || !userId) return [];

  try {
    const historyRef = collection(getProductionDb(), "users", userId, "history");
    const q = query(
      historyRef,
      orderBy("timestamp", "desc"),
      limit(maxEntries),
    );

    const querySnapshot = await getDocs(q);
    const history: ProgressEntry[] = [];
    querySnapshot.forEach((doc) => {
      history.push({ id: doc.id, ...doc.data() } as ProgressEntry);
    });
    return history;
  } catch (error) {
    console.error("Error fetching from cloud:", error);
    return [];
  }
};
