import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from '../lib/firebase.js';
import {
  SEED_CUSTOMERS,
  SEED_INSIGHTS,
  SEED_NOTIFICATIONS,
  SEED_ORDERS,
  SEED_TASKS,
  SEED_TEAM,
} from '../data/seedData.js';
import { makeSafeId } from '../utils/format.js';
import { useAuth } from './AuthContext.jsx';

const WorkspaceContext = createContext(null);

function applyThemeToDom(mode) {
  const root = document.documentElement;
  const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  const shouldBeDark = mode === 'dark' || (mode === 'system' && prefersDark);
  root.classList.toggle('dark', shouldBeDark);
}

function stripUndefined(obj) {
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) out[k] = v;
  }
  return out;
}

export function WorkspaceProvider({ children }) {
  const { user, authReady } = useAuth();
  const [profile, setProfile] = useState(null);
  const [customers, setCustomers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [tasks, setTasks] = useState([]);
  const [team, setTeam] = useState([]);
  const [notifications, setNotifications] = useState([]);
  const [conversations, setConversations] = useState([]);
  const [insights, setInsights] = useState([]);
  const [loading, setLoading] = useState(true);
  const [hasSeeded, setHasSeeded] = useState(false);
  const [localTheme, setLocalTheme] = useState(() => {
    const saved = localStorage.getItem('bf-theme');
    return saved === 'light' || saved === 'system' ? saved : 'dark';
  });
  const [localCompact, setLocalCompact] = useState(() => localStorage.getItem('bf-compact') === 'true');

  const theme = profile?.theme ?? localTheme;
  const compactSidebar = profile?.compactSidebar ?? localCompact;

  useEffect(() => {
    applyThemeToDom(theme);
    localStorage.setItem('bf-theme', theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem('bf-compact', String(compactSidebar));
  }, [compactSidebar]);

  useEffect(() => {
    if (!authReady) return;
    if (!user) {
      setProfile(null);
      setCustomers([]);
      setOrders([]);
      setTasks([]);
      setTeam([]);
      setNotifications([]);
      setConversations([]);
      setInsights([]);
      setHasSeeded(false);
      setLoading(false);
      return;
    }

    const uid = user.uid;
    setLoading(true);

    const profileRef = doc(db, 'users', uid);
    const seedRef = doc(db, 'users', uid, 'meta', 'seed');

    void (async () => {
      try {
        const snap = await getDoc(profileRef);
        if (!snap.exists() && user.emailVerified) {
          const initialProfile = {
            ownerId: uid,
            fullName: user.displayName || user.email?.split('@')[0] || 'Business Owner',
            email: user.email || 'owner@businessflow.ai',
            role: 'Workspace Owner',
            phone: '',
            bio: 'Leading operations and growth with BusinessFlow AI.',
            avatarUrl: user.photoURL || '',
            businessName: 'BusinessFlow Studio',
            industry: 'SaaS & Operations',
            website: 'https://businessflow.ai',
            address: '548 Market St, San Francisco, CA',
            currency: 'USD',
            timezone: 'America/Los_Angeles',
            language: 'English (US)',
            dateFormat: 'MMM DD, YYYY',
            theme: localTheme,
            compactSidebar: localCompact,
            twoFactorEnabled: false,
            notifEmail: true,
            notifOrders: true,
            notifTasks: true,
            notifWeekly: true,
            notifAiInsights: true,
            plan: 'Growth',
            connectedIntegrations: ['stripe', 'slack'],
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          await setDoc(profileRef, initialProfile);
        }
        const seedSnap = await getDoc(seedRef);
        setHasSeeded(seedSnap.exists());
      } catch (err) {
        console.error('Bootstrap error:', err);
      }
    })();

    const unsubs = [];

    unsubs.push(
      onSnapshot(
        profileRef,
        (snap) => {
          if (snap.exists()) {
            setProfile(snap.data());
          }
          setLoading(false);
        },
        (err) => {
          console.error('Profile listener error:', err);
          setLoading(false);
        },
      ),
    );

    const makeListSub = (colName, setter, sortField, maxDocs = 100) => {
      const path = `users/${uid}/${colName}`;
      const q = query(
        collection(db, path),
        where('ownerId', '==', uid),
        orderBy(sortField, 'desc'),
        limit(maxDocs),
      );
      unsubs.push(
        onSnapshot(
          q,
          (snap) => {
            setter(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
          },
          (err) => handleFirestoreError(err, OperationType.LIST, path),
        ),
      );
    };

    makeListSub('customers', setCustomers, 'createdAt', 100);
    makeListSub('orders', setOrders, 'createdAt', 100);
    makeListSub('tasks', setTasks, 'createdAt', 120);
    makeListSub('team', setTeam, 'createdAt', 50);
    makeListSub('notifications', setNotifications, 'createdAt', 30);
    makeListSub('conversations', setConversations, 'updatedAt', 40);
    makeListSub('insights', setInsights, 'createdAt', 40);

    return () => {
      unsubs.forEach((fn) => fn());
    };
  }, [user, authReady]);

  const workspaceSnapshot = useMemo(() => {
    const validOrders = orders.filter((o) => o.fulfillmentStatus !== 'Cancelled');
    const totalRevenue = validOrders.reduce((acc, o) => acc + (o.total || 0), 0);
    const activeCustomers = customers.filter((c) => c.status === 'Active').length;
    const leadCustomers = customers.filter((c) => c.status === 'Lead').length;
    const openTasks = tasks.filter((t) => t.status !== 'Completed').length;
    const overdueTasks = tasks.filter((t) => t.status !== 'Completed' && (t.priority === 'High' || t.priority === 'Urgent')).length;
    const completedTasks = tasks.filter((t) => t.status === 'Completed').length;
    const topCustomers = [...customers]
      .sort((a, b) => b.totalSpent - a.totalSpent)
      .slice(0, 4)
      .map((c) => `${c.name} (${c.company}: $${c.totalSpent.toLocaleString()})`);

    const categoryTotals = new Map();
    for (const o of validOrders) {
      const cat = o.category || 'Software';
      categoryTotals.set(cat, (categoryTotals.get(cat) || 0) + (o.total || 0));
    }
    const categoryBreakdown = Array.from(categoryTotals.entries())
      .map(([cat, amt]) => `${cat}: $${amt.toLocaleString()}`)
      .join(', ');

    const recentOrdersSummary = orders
      .slice(0, 6)
      .map((o) => `#${o.orderNumber} ${o.customerName} $${o.total} (${o.paymentStatus}/${o.fulfillmentStatus})`)
      .join('; ');

    const taskSummary = tasks
      .filter((t) => t.status !== 'Completed')
      .slice(0, 6)
      .map((t) => `${t.title} [${t.status}, ${t.priority}, due ${t.dueDate}]`)
      .join('; ');

    return {
      totalRevenue,
      orderCount: orders.length,
      customerCount: customers.length,
      activeCustomers,
      leadCustomers,
      openTasks,
      overdueTasks,
      completedTasks,
      avgOrderValue: validOrders.length > 0 ? totalRevenue / validOrders.length : 0,
      topCustomers,
      recentOrdersSummary,
      categoryBreakdown,
      taskSummary,
    };
  }, [customers, orders, tasks]);

  const requireUid = useCallback(() => {
    if (!user) throw new Error('You must be signed in.');
    return user.uid;
  }, [user]);

  const loadSampleData = useCallback(async () => {
    const uid = requireUid();
    const seedRef = doc(db, 'users', uid, 'meta', 'seed');
    const existingSeed = await getDoc(seedRef);
    if (existingSeed.exists()) {
      setHasSeeded(true);
      return false;
    }

    const batch = writeBatch(db);
    SEED_CUSTOMERS.forEach((c, idx) => {
      const ref = doc(db, 'users', uid, 'customers', `seed-cust-${idx + 1}`);
      batch.set(ref, { ...c, ownerId: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    });
    SEED_ORDERS.forEach((o, idx) => {
      const ref = doc(db, 'users', uid, 'orders', `seed-ord-${idx + 1}`);
      batch.set(ref, { ...o, ownerId: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    });
    SEED_TASKS.forEach((t, idx) => {
      const ref = doc(db, 'users', uid, 'tasks', `seed-task-${idx + 1}`);
      batch.set(ref, { ...t, ownerId: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    });
    SEED_TEAM.forEach((m, idx) => {
      const ref = doc(db, 'users', uid, 'team', `seed-team-${idx + 1}`);
      batch.set(ref, { ...m, ownerId: uid, createdAt: serverTimestamp(), updatedAt: serverTimestamp() });
    });
    SEED_NOTIFICATIONS.forEach((n, idx) => {
      const ref = doc(db, 'users', uid, 'notifications', `seed-notif-${idx + 1}`);
      batch.set(ref, { ...n, ownerId: uid, createdAt: serverTimestamp() });
    });
    SEED_INSIGHTS.forEach((ins, idx) => {
      const ref = doc(db, 'users', uid, 'insights', `seed-insight-${idx + 1}`);
      batch.set(ref, { ...ins, ownerId: uid, createdAt: serverTimestamp() });
    });
    batch.set(seedRef, { ownerId: uid, seeded: true, seededAt: serverTimestamp() });

    try {
      await batch.commit();
      setHasSeeded(true);
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}/meta/seed`);
    }
  }, [requireUid]);

  const updateUserProfile = useCallback(
    async (patch) => {
      const uid = requireUid();
      const path = `users/${uid}`;
      const ref = doc(db, path);
      try {
        const cleaned = stripUndefined({
          fullName: patch.fullName,
          email: patch.email,
          role: patch.role,
          phone: patch.phone,
          bio: patch.bio,
          avatarUrl: patch.avatarUrl,
          businessName: patch.businessName,
          industry: patch.industry,
          website: patch.website,
          address: patch.address,
          currency: patch.currency,
          timezone: patch.timezone,
          language: patch.language,
          dateFormat: patch.dateFormat,
          theme: patch.theme,
          compactSidebar: patch.compactSidebar,
          twoFactorEnabled: patch.twoFactorEnabled,
          notifEmail: patch.notifEmail,
          notifOrders: patch.notifOrders,
          notifTasks: patch.notifTasks,
          notifWeekly: patch.notifWeekly,
          notifAiInsights: patch.notifAiInsights,
          plan: patch.plan,
          connectedIntegrations: patch.connectedIntegrations,
          updatedAt: serverTimestamp(),
        });
        await updateDoc(ref, cleaned);
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [requireUid],
  );

  const setThemeMode = useCallback(
    async (mode) => {
      setLocalTheme(mode);
      applyThemeToDom(mode);
      if (user && user.emailVerified && profile) {
        await updateUserProfile({ theme: mode });
      }
    },
    [user, profile, updateUserProfile],
  );

  const setCompactSidebar = useCallback(
    async (compact) => {
      setLocalCompact(compact);
      if (user && user.emailVerified && profile) {
        await updateUserProfile({ compactSidebar: compact });
      }
    },
    [user, profile, updateUserProfile],
  );

  const addCustomer = useCallback(
    async (data) => {
      const uid = requireUid();
      const id = makeSafeId('cust');
      const path = `users/${uid}/customers/${id}`;
      try {
        await setDoc(doc(db, path), {
          ...stripUndefined(data),
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [requireUid],
  );

  const updateCustomer = useCallback(
    async (id, patch) => {
      const uid = requireUid();
      const path = `users/${uid}/customers/${id}`;
      try {
        await updateDoc(
          doc(db, path),
          stripUndefined({
            name: patch.name,
            company: patch.company,
            email: patch.email,
            phone: patch.phone,
            type: patch.type,
            status: patch.status,
            totalSpent: patch.totalSpent,
            ordersCount: patch.ordersCount,
            location: patch.location,
            notes: patch.notes,
            lastContact: patch.lastContact,
            updatedAt: serverTimestamp(),
          }),
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [requireUid],
  );

  const deleteCustomer = useCallback(
    async (id) => {
      const uid = requireUid();
      const path = `users/${uid}/customers/${id}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [requireUid],
  );

  const addOrder = useCallback(
    async (data) => {
      const uid = requireUid();
      const id = makeSafeId('ord');
      const path = `users/${uid}/orders/${id}`;
      try {
        await setDoc(doc(db, path), {
          ...stripUndefined(data),
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [requireUid],
  );

  const updateOrder = useCallback(
    async (id, patch) => {
      const uid = requireUid();
      const path = `users/${uid}/orders/${id}`;
      try {
        await updateDoc(
          doc(db, path),
          stripUndefined({
            orderNumber: patch.orderNumber,
            customerId: patch.customerId,
            customerName: patch.customerName,
            customerEmail: patch.customerEmail,
            category: patch.category,
            items: patch.items,
            subtotal: patch.subtotal,
            discount: patch.discount,
            tax: patch.tax,
            shipping: patch.shipping,
            total: patch.total,
            paymentStatus: patch.paymentStatus,
            fulfillmentStatus: patch.fulfillmentStatus,
            shippingAddress: patch.shippingAddress,
            orderDate: patch.orderDate,
            notes: patch.notes,
            updatedAt: serverTimestamp(),
          }),
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [requireUid],
  );

  const deleteOrder = useCallback(
    async (id) => {
      const uid = requireUid();
      const path = `users/${uid}/orders/${id}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [requireUid],
  );

  const addTask = useCallback(
    async (data) => {
      const uid = requireUid();
      const id = makeSafeId('task');
      const path = `users/${uid}/tasks/${id}`;
      try {
        await setDoc(doc(db, path), {
          ...stripUndefined(data),
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [requireUid],
  );

  const updateTask = useCallback(
    async (id, patch) => {
      const uid = requireUid();
      const path = `users/${uid}/tasks/${id}`;
      try {
        await updateDoc(
          doc(db, path),
          stripUndefined({
            title: patch.title,
            description: patch.description,
            status: patch.status,
            priority: patch.priority,
            assignee: patch.assignee,
            project: patch.project,
            dueDate: patch.dueDate,
            subtasks: patch.subtasks,
            comments: patch.comments,
            attachmentsCount: patch.attachmentsCount,
            orderIndex: patch.orderIndex,
            updatedAt: serverTimestamp(),
          }),
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [requireUid],
  );

  const deleteTask = useCallback(
    async (id) => {
      const uid = requireUid();
      const path = `users/${uid}/tasks/${id}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [requireUid],
  );

  const addTeamMember = useCallback(
    async (data) => {
      const uid = requireUid();
      const id = makeSafeId('team');
      const path = `users/${uid}/team/${id}`;
      try {
        await setDoc(doc(db, path), {
          ...stripUndefined(data),
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [requireUid],
  );

  const updateTeamMember = useCallback(
    async (id, patch) => {
      const uid = requireUid();
      const path = `users/${uid}/team/${id}`;
      try {
        await updateDoc(
          doc(db, path),
          stripUndefined({
            name: patch.name,
            email: patch.email,
            role: patch.role,
            status: patch.status,
            department: patch.department,
            joinedDate: patch.joinedDate,
            updatedAt: serverTimestamp(),
          }),
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [requireUid],
  );

  const deleteTeamMember = useCallback(
    async (id) => {
      const uid = requireUid();
      const path = `users/${uid}/team/${id}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [requireUid],
  );

  const markNotificationRead = useCallback(
    async (id) => {
      const uid = requireUid();
      const path = `users/${uid}/notifications/${id}`;
      try {
        await updateDoc(doc(db, path), { read: true });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [requireUid],
  );

  const markAllNotificationsRead = useCallback(async () => {
    const uid = requireUid();
    const unread = notifications.filter((n) => !n.read);
    if (!unread.length) return;
    const batch = writeBatch(db);
    unread.forEach((n) => {
      batch.update(doc(db, 'users', uid, 'notifications', n.id), { read: true });
    });
    try {
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${uid}/notifications`);
    }
  }, [requireUid, notifications]);

  const addInsight = useCallback(
    async (data) => {
      const uid = requireUid();
      const id = makeSafeId('ins');
      const path = `users/${uid}/insights/${id}`;
      try {
        await setDoc(doc(db, path), {
          ...stripUndefined(data),
          ownerId: uid,
          createdAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [requireUid],
  );

  const deleteInsight = useCallback(
    async (id) => {
      const uid = requireUid();
      const path = `users/${uid}/insights/${id}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [requireUid],
  );

  const createConversation = useCallback(
    async (title) => {
      const uid = requireUid();
      const id = makeSafeId('conv');
      const path = `users/${uid}/conversations/${id}`;
      try {
        await setDoc(doc(db, path), {
          ownerId: uid,
          title: title.slice(0, 140) || 'New Analysis',
          lastMessagePreview: '',
          messageCount: 0,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
        return id;
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, path);
      }
    },
    [requireUid],
  );

  const renameConversation = useCallback(
    async (id, title) => {
      const uid = requireUid();
      const path = `users/${uid}/conversations/${id}`;
      try {
        await updateDoc(doc(db, path), {
          title: title.trim().slice(0, 140) || 'Untitled Conversation',
          updatedAt: serverTimestamp(),
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [requireUid],
  );

  const deleteConversation = useCallback(
    async (id) => {
      const uid = requireUid();
      const path = `users/${uid}/conversations/${id}`;
      try {
        await deleteDoc(doc(db, path));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, path);
      }
    },
    [requireUid],
  );

  const addMessage = useCallback(
    async (conversationId, payload) => {
      const uid = requireUid();
      const msgId = makeSafeId('msg');
      const msgPath = `users/${uid}/conversations/${conversationId}/messages/${msgId}`;
      const convPath = `users/${uid}/conversations/${conversationId}`;
      const existingConv = conversations.find((c) => c.id === conversationId);
      const nextCount = (existingConv?.messageCount ?? 0) + 1;
      try {
        const msgData = {
          ownerId: uid,
          conversationId,
          role: payload.role,
          content: payload.content.slice(0, 12000),
          feedback: 'none',
          savedAsInsight: false,
          createdAt: serverTimestamp(),
        };
        if (payload.metrics && payload.metrics.length > 0) {
          msgData.metrics = payload.metrics.slice(0, 8);
        }
        await setDoc(doc(db, msgPath), msgData);
        await updateDoc(doc(db, convPath), {
          lastMessagePreview: payload.content.replace(/\s+/g, ' ').slice(0, 180),
          messageCount: nextCount,
          updatedAt: serverTimestamp(),
        });
        return msgId;
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, msgPath);
      }
    },
    [requireUid, conversations],
  );

  const updateMessageMeta = useCallback(
    async (conversationId, messageId, patch) => {
      const uid = requireUid();
      const path = `users/${uid}/conversations/${conversationId}/messages/${messageId}`;
      try {
        await updateDoc(doc(db, path), stripUndefined(patch));
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, path);
      }
    },
    [requireUid],
  );

  return (
    <WorkspaceContext.Provider
      value={{
        profile,
        customers,
        orders,
        tasks,
        team,
        notifications,
        conversations,
        insights,
        loading,
        hasSeeded,
        theme,
        compactSidebar,
        workspaceSnapshot,
        setThemeMode,
        setCompactSidebar,
        updateUserProfile,
        loadSampleData,
        addCustomer,
        updateCustomer,
        deleteCustomer,
        addOrder,
        updateOrder,
        deleteOrder,
        addTask,
        updateTask,
        deleteTask,
        addTeamMember,
        updateTeamMember,
        deleteTeamMember,
        markNotificationRead,
        markAllNotificationsRead,
        addInsight,
        deleteInsight,
        createConversation,
        renameConversation,
        deleteConversation,
        addMessage,
        updateMessageMeta,
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used within WorkspaceProvider');
  return ctx;
}
