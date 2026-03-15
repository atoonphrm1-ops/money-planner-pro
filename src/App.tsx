import React, { useState, useEffect, useMemo, useRef } from 'react';
import { 
  PieChart, Pie, Cell, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip as RechartsTooltip, ResponsiveContainer, Legend
} from 'recharts';
import { 
  LayoutDashboard, Calendar, PlusCircle, Tags, Package, PieChart as PieChartIcon, 
  Settings, ChevronDown, CheckCircle2, Menu, X, Upload, Download, Filter, 
  Edit, Trash2, ChevronLeft, ChevronRight, AlertCircle, Plus, Store, Database, AlertTriangle,
  ArrowUpRight, ArrowDownRight, Cloud, CloudOff, LogOut, Lock, Mail, User
} from 'lucide-react';

// --- FIREBASE IMPORTS ---
import { initializeApp } from 'firebase/app';
import { 
  getAuth, 
  onAuthStateChanged, 
  signInWithEmailAndPassword, 
  createUserWithEmailAndPassword, 
  signOut 
} from 'firebase/auth';
import { getFirestore, collection, doc, setDoc, deleteDoc, onSnapshot } from 'firebase/firestore';

// ==========================================
// 🔥 FIREBASE CONFIG ของคุณ (phasorganize-db)
// ==========================================
const firebaseConfig = {
  apiKey: "AIzaSyB7E3XgJUdHaBXv87mxZNWJ8M3YQazFgR0",
  authDomain: "phasorganize-db-a96b6.firebaseapp.com",
  databaseURL: "https://phasorganize-db-a96b6-default-rtdb.firebaseio.com",
  projectId: "phasorganize-db-a96b6",
  storageBucket: "phasorganize-db-a96b6.firebasestorage.app",
  messagingSenderId: "449788564726",
  appId: "1:449788564726:web:498d0f8b8ccdd59d2248d7"
};

// Initialize Firebase
const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const appId = 'phasorganize-app';

// --- INITIAL CONFIG ---
const initialBranches = ['สาขา 1 (ป่ามะพร้าว)', 'สาขา 2 (หน้าโลตัส)'];
const initialCategories = {
  income: ['ยอดขายหน้าร้าน', 'ยอดขาย Delivery', 'รายรับอื่นๆ'],
  expense: ['วัตถุดิบ (ชา, กาแฟ, น้ำตาล)', 'แพ็กเกจจิ้ง (แก้ว, หลอด, ถุง)', 'ค่าน้ำแข็ง', 'ค่าน้ำ/ค่าไฟ/ค่าเช่า', 'ค่าแรง/เงินเดือน', 'ค่าใช้จ่ายเบ็ดเตล็ด']
};

const COLORS = ['#22c55e', '#3b82f6', '#f59e0b', '#ef4444', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316', '#64748b'];

const formatCurrency = (num) => {
  return '฿' + (num || 0).toLocaleString('en-US', { minimumFractionDigits: 0, maximumFractionDigits: 0 });
};

export default function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [currentDate, setCurrentDate] = useState(new Date());

  // --- FIREBASE AUTH STATE ---
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState(null);

  // --- APP STATES ---
  const [transactions, setTransactions] = useState([]);
  const [categories, setCategories] = useState(initialCategories);
  const [inventory, setInventory] = useState([]);
  const [budgets, setBudgets] = useState({});
  const [branches, setBranches] = useState(initialBranches);

  // --- โหลด Tailwind CSS อัตโนมัติ ---
  useEffect(() => {
    if (!document.getElementById('tailwind-script')) {
      const script = document.createElement('script');
      script.id = 'tailwind-script';
      script.src = 'https://cdn.tailwindcss.com';
      document.head.appendChild(script);
    }
  }, []);

  // 1. ตรวจสอบสถานะการ Login
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
      setIsLoading(false);
    });
    return () => unsubscribe();
  }, []);

  // 2. Sync Data from Firestore (ทำงานเฉพาะเมื่อ Login แล้ว)
  useEffect(() => {
    if (!user) return;

    const handleDbError = (err) => {
      console.error("Sync Error:", err);
      setErrorMsg(`ไม่สามารถโหลดข้อมูลได้: ${err.message}`);
    };

    // A. Sync Transactions
    const txRef = collection(db, 'artifacts', appId, 'users', user.uid, 'transactions');
    const unsubTx = onSnapshot(txRef, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      data.sort((a, b) => new Date(b.date) - new Date(a.date));
      setTransactions(data);
    }, handleDbError);

    // B. Sync Inventory
    const invRef = collection(db, 'artifacts', appId, 'users', user.uid, 'inventory');
    const unsubInv = onSnapshot(invRef, (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setInventory(data);
    }, handleDbError);

    // C. Sync Settings
    const setRef = doc(db, 'artifacts', appId, 'users', user.uid, 'settings', 'main');
    const unsubSet = onSnapshot(setRef, async (snapshot) => {
      if (snapshot.exists()) {
        const data = snapshot.data();
        if (data.categories) setCategories(data.categories);
        if (data.branches) setBranches(data.branches);
        if (data.budgets) setBudgets(data.budgets);
      } else {
        try {
          await setDoc(setRef, { categories: initialCategories, branches: initialBranches, budgets: {} });
        } catch (err) { handleDbError(err); }
      }
      setErrorMsg(null);
    }, handleDbError);

    return () => { unsubTx(); unsubInv(); unsubSet(); };
  }, [user]);


  // --- CLOUD ACTION HANDLERS ---
  const handleUpdateSettings = async (newSettings) => {
    if(!user) return;
    try { await setDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'settings', 'main'), newSettings, { merge: true }); } 
    catch (err) { alert(`Error: ${err.message}`); }
  };

  const handleAddTransaction = async (tx) => {
    if(!user) return;
    try { await setDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'transactions', tx.id), tx); } 
    catch (err) { alert(`Error: ${err.message}`); }
  };

  const handleDeleteTransaction = async (id) => {
    if(!user) return;
    if(confirm('คุณต้องการลบรายการนี้ใช่หรือไม่?')) {
      try { await deleteDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'transactions', id)); } 
      catch (err) { alert(`Error: ${err.message}`); }
    }
  };

  const handleAddInventory = async (item) => {
    if(!user) return;
    try { await setDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'inventory', item.id), item); } 
    catch (err) { alert(`Error: ${err.message}`); }
  };

  const handleUpdateInventory = async (item, delta) => {
    if(!user) return;
    const newAmount = Math.max(0, item.amount + delta);
    try { await setDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'inventory', item.id), { ...item, amount: newAmount }); } 
    catch (err) { alert(`Error: ${err.message}`); }
  };

  const handleDeleteInventory = async (id) => {
    if(!user) return;
    if(confirm('ลบรายการวัตถุดิบนี้?')) {
      try { await deleteDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'inventory', id)); } 
      catch (err) { alert(`Error: ${err.message}`); }
    }
  };

  const handleClearData = async () => {
    if(!user) return;
    if(prompt('พิมพ์คำว่า "CONFIRM" เพื่อยืนยันการล้างข้อมูลทั้งหมดในบัญชีนี้') === 'CONFIRM') {
       try {
         const txPromises = transactions.map(tx => deleteDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'transactions', tx.id)));
         const invPromises = inventory.map(item => deleteDoc(doc(db, 'artifacts', appId, 'users', user.uid, 'inventory', item.id)));
         
         await Promise.all([...txPromises, ...invPromises]);
         await handleUpdateSettings({ budgets: {} });
         alert('ล้างข้อมูลเรียบร้อยแล้ว');
       } catch (err) { alert(`Error: ${err.message}`); }
    }
  };

  const handleLogout = async () => {
    if (confirm('คุณต้องการออกจากระบบใช่หรือไม่?')) {
      await signOut(auth);
    }
  };

  const exportToCSV = () => {
    if (transactions.length === 0) return alert('ไม่มีข้อมูลสำหรับ Export');
    const headers = ['วันที่', 'สาขา', 'ประเภท', 'หมวดหมู่', 'จำนวนแก้ว', 'เงินสด', 'เงินโอน', 'ยอดรวม', 'รายละเอียด'];
    const rows = transactions.map(tx => [tx.date, tx.branch, tx.type === 'income' ? 'รายรับ' : 'รายจ่าย', tx.category, tx.cups || 0, tx.cash || 0, tx.transfer || 0, tx.total, `"${(tx.detail || '').replace(/"/g, '""')}"`]);
    const csvContent = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob(['\uFEFF' + csvContent], { type: 'text/csv;charset=utf-8;' }); 
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `รายงานการเงิน_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
  };

  const navItems = [
    { id: 'dashboard', label: 'ภาพรวม (Dashboard)', icon: LayoutDashboard },
    { id: 'calendar', label: 'ปฏิทินรายรับ-จ่าย', icon: Calendar },
    { id: 'record', label: 'บันทึกรายการ', icon: PlusCircle },
    { id: 'categories', label: 'จัดการหมวดหมู่', icon: Tags },
    { id: 'inventory', label: 'สต๊อกวัตถุดิบ', icon: Package },
    { id: 'budget', label: 'ตั้งงบประมาณ', icon: PieChartIcon },
  ];

  // --- UI: หน้าต่างโหลดข้อมูล ---
  if (isLoading) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-slate-50 p-6 text-center">
        <style>{`@import url('https://fonts.googleapis.com/css2?family=Prompt:wght@300;400;500;600;700&display=swap'); * { font-family: 'Prompt', sans-serif; }`}</style>
        <div className="w-16 h-16 border-4 border-blue-200 border-t-blue-600 rounded-full animate-spin mb-6"></div>
        <h2 className="text-xl font-bold text-slate-800 mb-2">กำลังโหลดระบบ...</h2>
      </div>
    );
  }

  // --- UI: หน้า Login / Register ---
  if (!user) {
    return <LoginScreen auth={auth} />;
  }

  // --- UI: ระบบหลัก (เมื่อ Login แล้ว) ---
  return (
    <div className="min-h-screen bg-[#f8fafc] text-[#1e293b]">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Prompt:wght@300;400;500;600;700&display=swap');
        * { font-family: 'Prompt', sans-serif; }
        ::-webkit-scrollbar { width: 6px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: #cbd5e1; border-radius: 10px; }
      `}</style>

      {/* MOBILE MENU BUTTON & OVERLAY */}
      <button className="md:hidden fixed bottom-6 right-6 z-50 bg-blue-600 text-white p-4 rounded-full shadow-2xl" onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}>
        {isMobileMenuOpen ? <X size={24} /> : <Menu size={24} />}
      </button>

      {isMobileMenuOpen && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-30 md:hidden" onClick={() => setIsMobileMenuOpen(false)}></div>
      )}

      <div className="flex">
        {/* SIDEBAR */}
        <aside className={`fixed md:sticky top-0 left-0 h-screen w-64 bg-white border-r border-slate-200 z-40 transition-transform duration-300 md:translate-x-0 flex flex-col ${isMobileMenuOpen ? 'translate-x-0 shadow-2xl' : '-translate-x-full'}`}>
          <div className="p-6">
            <div className="flex items-center gap-3 mb-8">
              <div className="w-10 h-10 bg-blue-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-blue-200">
                <Store size={22} />
              </div>
              <span className="font-bold text-lg tracking-tight">MoneyPlanner<span className="text-blue-600">Pro</span></span>
            </div>
            
            <nav className="space-y-1">
              {navItems.map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button key={item.id} onClick={() => { setActiveTab(item.id); setIsMobileMenuOpen(false); }} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group ${isActive ? 'bg-blue-600 text-white shadow-md shadow-blue-100' : 'text-slate-600 hover:bg-slate-50'}`}>
                    <Icon size={18} className={isActive ? 'text-white' : 'text-slate-400 group-hover:text-blue-500'} />
                    <span className="text-sm font-medium">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="mt-auto p-6 bg-white border-t border-slate-50 space-y-2">
            <button onClick={() => { setActiveTab('settings'); setIsMobileMenuOpen(false); }} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${activeTab === 'settings' ? 'bg-slate-800 text-white' : 'text-slate-500 hover:bg-slate-50'}`}>
              <Settings size={18} />
              <span className="text-sm font-medium">ตั้งค่าระบบ</span>
            </button>
            <button onClick={handleLogout} className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all text-red-500 hover:bg-red-50`}>
              <LogOut size={18} />
              <span className="text-sm font-medium">ออกจากระบบ</span>
            </button>
          </div>
        </aside>

        {/* MAIN AREA */}
        <main className="flex-1 max-w-7xl mx-auto p-4 md:p-8 w-full">
          {/* HEADER */}
          <header className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 mb-8">
            <div className="pl-2 md:pl-0">
              <h1 className="text-2xl font-bold text-slate-800">
                {navItems.find(i => i.id === activeTab)?.label.split(' ')[0] || 'ตั้งค่าระบบ'}
              </h1>
              {errorMsg ? (
                <p className="text-xs sm:text-sm text-red-500 font-medium flex items-center gap-1 mt-1">
                  <CloudOff size={14}/> {errorMsg}
                </p>
              ) : (
                <p className="text-xs sm:text-sm text-emerald-600 font-medium flex items-center gap-1 mt-1">
                  <CheckCircle2 size={14}/> ข้อมูลซิงค์ออนไลน์เรียบร้อยแล้ว
                </p>
              )}
            </div>
            <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto">
              <div className="bg-blue-50 text-blue-700 px-3 sm:px-4 py-1.5 sm:py-2 rounded-full flex items-center gap-2 border border-blue-200 shadow-sm">
                <Cloud size={14} className="text-blue-500" />
                <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider">Cloud Sync</span>
                {!errorMsg && <div className="w-1.5 h-1.5 sm:w-2 sm:h-2 rounded-full bg-emerald-500 animate-pulse ml-1"></div>}
              </div>
              <div className="flex items-center gap-2 sm:gap-3 border-l border-slate-200 pl-3 sm:pl-4">
                <div className="hidden md:block">
                  <p className="text-sm font-bold text-slate-800 leading-tight">บัญชีผู้ใช้</p>
                  <p className="text-[10px] text-slate-500">{user.email}</p>
                </div>
                <div className="w-8 h-8 sm:w-10 sm:h-10 rounded-full bg-slate-800 text-white flex items-center justify-center font-bold text-sm shadow-sm">
                  <User size={18} />
                </div>
              </div>
            </div>
          </header>

          {/* VIEWS SWITCH */}
          {activeTab === 'dashboard' && <DashboardView transactions={transactions} currentDate={currentDate} setCurrentDate={setCurrentDate} categories={categories} branches={branches} />}
          {activeTab === 'record' && <RecordView addTransaction={handleAddTransaction} deleteTransaction={handleDeleteTransaction} transactions={transactions} categories={categories} onExportCSV={exportToCSV} branches={branches} />}
          {activeTab === 'calendar' && <CalendarView transactions={transactions} currentDate={currentDate} setCurrentDate={setCurrentDate} />}
          {activeTab === 'categories' && <CategoriesView categories={categories} updateSettings={handleUpdateSettings} />}
          {activeTab === 'inventory' && <InventoryView inventory={inventory} onAdd={handleAddInventory} onUpdate={handleUpdateInventory} onDelete={handleDeleteInventory} />}
          {activeTab === 'budget' && <BudgetView budgets={budgets} updateSettings={handleUpdateSettings} categories={categories} transactions={transactions} currentDate={currentDate} />}
          {activeTab === 'settings' && <SettingsView updateSettings={handleUpdateSettings} branches={branches} onExportCSV={exportToCSV} onClearData={handleClearData} />}
        </main>
      </div>
    </div>
  );
}

// ==========================================
// 🔐 LOGIN COMPONENT
// ==========================================
function LoginScreen({ auth }) {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      if (isLogin) {
        await signInWithEmailAndPassword(auth, email, password);
      } else {
        await createUserWithEmailAndPassword(auth, email, password);
      }
    } catch (err) {
      // แปลข้อความ Error ยอดฮิตให้เป็นภาษาไทย
      if (err.code === 'auth/invalid-credential') setError('อีเมลหรือรหัสผ่านไม่ถูกต้อง');
      else if (err.code === 'auth/email-already-in-use') setError('อีเมลนี้ถูกใช้งานไปแล้ว');
      else if (err.code === 'auth/weak-password') setError('รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร');
      else setError(`เกิดข้อผิดพลาด: ${err.message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Prompt:wght@300;400;500;600;700&display=swap'); * { font-family: 'Prompt', sans-serif; }`}</style>
      
      <div className="bg-white max-w-md w-full rounded-[2rem] shadow-xl border border-slate-100 overflow-hidden animate-in zoom-in-95 duration-500">
        <div className="bg-blue-600 p-8 text-center relative overflow-hidden">
          <div className="absolute -top-10 -right-10 w-40 h-40 bg-blue-500 rounded-full blur-2xl opacity-50"></div>
          <div className="w-16 h-16 bg-white rounded-2xl flex items-center justify-center mx-auto mb-4 shadow-lg rotate-3 relative z-10">
            <Store size={32} className="text-blue-600" />
          </div>
          <h1 className="text-2xl font-bold text-white relative z-10">Money Planner <span className="text-blue-200">Pro</span></h1>
          <p className="text-blue-100 text-sm mt-2 relative z-10">จัดการการเงินร้านของคุณในที่เดียว</p>
        </div>

        <div className="p-8">
          <div className="flex gap-4 mb-8">
            <button onClick={() => { setIsLogin(true); setError(''); }} className={`flex-1 pb-2 font-bold transition-all ${isLogin ? 'text-blue-600 border-b-2 border-blue-600' : 'text-slate-400 border-b-2 border-transparent hover:text-slate-600'}`}>เข้าสู่ระบบ</button>
            <button onClick={() => { setIsLogin(false); setError(''); }} className={`flex-1 pb-2 font-bold transition-all ${!isLogin ? 'text-blue-600 border-b-2 border-blue-600' : 'text-slate-400 border-b-2 border-transparent hover:text-slate-600'}`}>ลงทะเบียนร้านใหม่</button>
          </div>

          {error && (
            <div className="bg-red-50 text-red-600 p-3 rounded-xl text-sm font-medium mb-6 border border-red-100 flex items-center gap-2">
              <AlertTriangle size={16} className="shrink-0" />
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">อีเมล (Email)</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Mail size={18} className="text-slate-400" />
                </div>
                <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-xl py-3 pl-11 pr-4 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all outline-none" placeholder="owner@shop.com" />
              </div>
            </div>
            
            <div>
              <label className="block text-xs font-bold text-slate-500 uppercase tracking-wider mb-2">รหัสผ่าน (Password)</label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                  <Lock size={18} className="text-slate-400" />
                </div>
                <input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full bg-slate-50 border border-slate-200 rounded-xl py-3 pl-11 pr-4 text-sm focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-all outline-none" placeholder="อย่างน้อย 6 ตัวอักษร" />
              </div>
            </div>

            <button type="submit" disabled={loading} className="w-full bg-slate-800 text-white font-bold py-3.5 rounded-xl hover:bg-slate-900 transition-all shadow-lg flex justify-center items-center gap-2 mt-4 disabled:opacity-70 disabled:cursor-not-allowed">
              {loading ? (
                <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
              ) : isLogin ? 'เข้าสู่ระบบ' : 'สมัครสมาชิกใหม่'}
            </button>
          </form>
          
          <div className="mt-8 text-center text-xs text-slate-400">
            ระบบจัดเก็บข้อมูลบน Google Cloud Platform <br/> ปลอดภัย 100%
          </div>
        </div>
      </div>
    </div>
  );
}

// ==========================================
// SUB-COMPONENTS
// ==========================================

function DashboardView({ transactions, currentDate, setCurrentDate, categories, branches }) {
  const currentMonth = currentDate.getMonth();
  const currentYear = currentDate.getFullYear();
  const monthTxs = useMemo(() => transactions.filter(tx => {
    const d = new Date(tx.date);
    return d.getMonth() === currentMonth && d.getFullYear() === currentYear;
  }), [transactions, currentMonth, currentYear]);

  const summary = useMemo(() => monthTxs.reduce((acc, tx) => {
    if (tx.type === 'income') { acc.income += tx.total; acc.cups += Number(tx.cups) || 0; }
    else { acc.expense += tx.total; }
    return acc;
  }, { income: 0, expense: 0, net: 0, cups: 0 }), [monthTxs]);
  summary.net = summary.income - summary.expense;

  const incomeData = useMemo(() => {
    const data = {};
    monthTxs.filter(t => t.type === 'income').forEach(t => { data[t.category] = (data[t.category] || 0) + t.total; });
    return Object.keys(data).map((key, i) => ({ name: key, value: data[key], color: COLORS[i % COLORS.length] }));
  }, [monthTxs]);

  const expenseData = useMemo(() => {
    const data = {};
    monthTxs.filter(t => t.type === 'expense').forEach(t => { data[t.category] = (data[t.category] || 0) + t.total; });
    return Object.keys(data).map((key, i) => ({ name: key, value: data[key], color: COLORS[(i+3) % COLORS.length] }));
  }, [monthTxs]);

  const trendData = useMemo(() => {
    const daysInMonth = new Date(currentYear, currentMonth + 1, 0).getDate();
    const data = Array.from({ length: daysInMonth }, (_, i) => ({ day: i + 1, income: 0, expense: 0 }));
    monthTxs.forEach(tx => {
      const day = new Date(tx.date).getDate();
      if (tx.type === 'income') data[day - 1].income += tx.total;
      if (tx.type === 'expense') data[day - 1].expense += tx.total;
    });
    return data;
  }, [monthTxs, currentMonth, currentYear]);

  const branchData = branches.map(branchName => {
    const bTxs = monthTxs.filter(t => t.branch === branchName && t.type === 'income');
    const sales = bTxs.reduce((sum, t) => sum + t.total, 0);
    const cups = bTxs.reduce((sum, t) => sum + (Number(t.cups) || 0), 0);
    return { name: branchName, sales, cups, avg: cups > 0 ? (sales / cups).toFixed(2) : '0.00' };
  });

  const monthNames = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];

  return (
    <div className="space-y-6 animate-in fade-in duration-500">
      {/* HEADER WITH MONTH SELECTOR */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 bg-white p-4 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-100 shadow-sm">
        <div>
          <h2 className="text-lg sm:text-xl font-bold text-slate-800">สรุปภาพรวมการเงิน</h2>
          <p className="text-slate-500 text-xs sm:text-sm mt-1">ข้อมูลประจำเดือนที่เลือกจะแสดงผลในกราฟทั้งหมด</p>
        </div>
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-1.5 flex items-center shadow-inner w-full sm:w-auto justify-between sm:justify-start">
          <button onClick={() => {const d=new Date(currentDate); d.setMonth(d.getMonth()-1); setCurrentDate(d)}} className="p-2 hover:bg-white rounded-lg text-slate-500 transition-colors shadow-sm"><ChevronLeft size={18}/></button>
          <span className="text-sm font-bold text-blue-700 w-32 text-center">{monthNames[currentMonth]} {currentYear + 543}</span>
          <button onClick={() => {const d=new Date(currentDate); d.setMonth(d.getMonth()+1); setCurrentDate(d)}} className="p-2 hover:bg-white rounded-lg text-slate-500 transition-colors shadow-sm"><ChevronRight size={18}/></button>
        </div>
      </div>

      {/* STAT CARDS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <div className="bg-white p-5 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-100 shadow-sm relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-50 rounded-bl-full -mr-4 -mt-4 transition-transform group-hover:scale-110"></div>
          <p className="text-slate-500 text-xs sm:text-sm font-semibold mb-1">รายรับรวม</p>
          <h3 className="text-2xl sm:text-3xl font-bold text-emerald-600">{formatCurrency(summary.income)}</h3>
          <ArrowUpRight className="text-emerald-200 absolute bottom-4 sm:bottom-6 right-4 sm:right-6" size={40} />
        </div>
        <div className="bg-white p-5 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-100 shadow-sm relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-red-50 rounded-bl-full -mr-4 -mt-4 transition-transform group-hover:scale-110"></div>
          <p className="text-slate-500 text-xs sm:text-sm font-semibold mb-1">รายจ่ายรวม</p>
          <h3 className="text-2xl sm:text-3xl font-bold text-red-600">{formatCurrency(summary.expense)}</h3>
          <ArrowDownRight className="text-red-100 absolute bottom-4 sm:bottom-6 right-4 sm:right-6" size={40} />
        </div>
        <div className="bg-white p-5 sm:p-6 rounded-2xl sm:rounded-3xl border border-slate-100 shadow-sm relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-24 h-24 bg-blue-50 rounded-bl-full -mr-4 -mt-4 transition-transform group-hover:scale-110"></div>
          <p className="text-slate-500 text-xs sm:text-sm font-semibold mb-1">คงเหลือสุทธิ</p>
          <h3 className="text-2xl sm:text-3xl font-bold text-blue-600">{formatCurrency(summary.net)}</h3>
          <PieChartIcon className="text-blue-100 absolute bottom-4 sm:bottom-6 right-4 sm:right-6" size={40} />
        </div>
        <div className="bg-blue-600 p-5 sm:p-6 rounded-2xl sm:rounded-3xl shadow-xl shadow-blue-100 relative overflow-hidden text-white">
          <p className="text-blue-100 text-xs sm:text-sm font-semibold mb-1">ยอดแก้วสะสมรวม</p>
          <h3 className="text-3xl sm:text-4xl font-extrabold">{summary.cups.toLocaleString()}</h3>
          <p className="text-[10px] sm:text-xs text-blue-200 mt-1 uppercase tracking-widest font-bold">Cups sold</p>
          <Package className="text-white/20 absolute bottom-4 right-4 rotate-12" size={50} />
        </div>
      </div>

      {/* CROSS-CHECK BRANCHES */}
      <div className="bg-white p-5 sm:p-8 rounded-2xl sm:rounded-3xl border border-slate-100 shadow-sm">
        <h3 className="font-bold text-slate-700 mb-6 flex items-center gap-2 text-sm sm:text-base">
          <Store size={18} className="text-blue-600"/> ยอดขายแยกตามสาขา (Cross-check)
        </h3>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {branchData.map((branch, idx) => (
            <div key={idx} className="bg-slate-50 border border-slate-100 rounded-2xl p-4 sm:p-5 hover:border-blue-200 transition-colors">
              <h4 className="font-bold text-slate-800 mb-3 text-sm sm:text-base">{branch.name}</h4>
              <div className="flex justify-between items-end">
                <div>
                  <p className="text-[10px] sm:text-xs text-slate-500 mb-1">ยอดขายสาขา</p>
                  <p className="text-lg sm:text-xl font-black text-blue-600">{formatCurrency(branch.sales)}</p>
                </div>
                <div className="text-right">
                  <p className="text-[10px] sm:text-xs text-slate-500 mb-1">{branch.cups} แก้ว</p>
                  <p className="text-xs sm:text-sm font-bold text-emerald-600">เฉลี่ย ฿{branch.avg}/แก้ว</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* GRAPHS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white p-5 sm:p-8 rounded-2xl sm:rounded-3xl border border-slate-100 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <h3 className="font-bold text-slate-700 uppercase text-[10px] sm:text-xs tracking-widest">สัดส่วนรายรับ</h3>
            <div className="w-2 h-2 rounded-full bg-emerald-500"></div>
          </div>
          <div className="h-[250px] sm:h-[300px]">
            {incomeData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={incomeData} cx="50%" cy="50%" innerRadius={60} outerRadius={90} paddingAngle={5} dataKey="value" stroke="none">
                    {incomeData.map((entry, index) => <Cell key={index} fill={entry.color} />)}
                  </Pie>
                  <RechartsTooltip formatter={(v) => formatCurrency(v)} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-400 text-xs sm:text-sm font-medium">ยังไม่มีข้อมูลรายรับในเดือนนี้</div>
            )}
          </div>
        </div>

        <div className="bg-white p-5 sm:p-8 rounded-2xl sm:rounded-3xl border border-slate-100 shadow-sm">
          <div className="flex items-center justify-between mb-6">
            <h3 className="font-bold text-slate-700 uppercase text-[10px] sm:text-xs tracking-widest">สัดส่วนรายจ่าย</h3>
            <div className="w-2 h-2 rounded-full bg-red-500"></div>
          </div>
          <div className="h-[250px] sm:h-[300px]">
            {expenseData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie data={expenseData} cx="50%" cy="50%" innerRadius={60} outerRadius={90} paddingAngle={2} dataKey="value" stroke="none">
                    {expenseData.map((entry, index) => <Cell key={index} fill={entry.color} />)}
                  </Pie>
                  <RechartsTooltip formatter={(v) => formatCurrency(v)} />
                  <Legend iconType="circle" wrapperStyle={{ fontSize: '12px' }} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-full flex items-center justify-center text-slate-400 text-xs sm:text-sm font-medium">ยังไม่มีข้อมูลรายจ่ายในเดือนนี้</div>
            )}
          </div>
        </div>
      </div>

      {/* TREND CHART */}
      <div className="bg-white p-5 sm:p-8 rounded-2xl sm:rounded-3xl border border-slate-100 shadow-sm overflow-hidden">
        <h3 className="font-bold text-slate-700 mb-8 flex items-center gap-2 text-sm sm:text-base">
          <div className="w-1.5 h-5 sm:h-6 bg-blue-600 rounded-full"></div>
          แนวโน้มรายรับ-รายจ่าย (รายวัน)
        </h3>
        <div className="h-[250px] sm:h-[350px] -ml-4 sm:ml-0">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trendData} margin={{ left: -20, right: 10, top: 10, bottom: 0 }}>
              <defs>
                <linearGradient id="colorIncome" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#22c55e" stopOpacity={0.2}/><stop offset="95%" stopColor="#22c55e" stopOpacity={0}/></linearGradient>
                <linearGradient id="colorExpense" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#ef4444" stopOpacity={0.2}/><stop offset="95%" stopColor="#ef4444" stopOpacity={0}/></linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
              <XAxis dataKey="day" axisLine={false} tickLine={false} tick={{fontSize: 10, fill: '#64748b'}} />
              <YAxis axisLine={false} tickLine={false} tick={{fontSize: 10, fill: '#64748b'}} tickFormatter={(v) => v >= 1000 ? `${v/1000}k` : v} />
              <RechartsTooltip formatter={(v) => formatCurrency(v)} />
              <Area type="monotone" dataKey="income" name="รายรับ" stroke="#22c55e" strokeWidth={3} fill="url(#colorIncome)" />
              <Area type="monotone" dataKey="expense" name="รายจ่าย" stroke="#ef4444" strokeWidth={3} fill="url(#colorExpense)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

function RecordView({ transactions, addTransaction, deleteTransaction, categories, onExportCSV, branches }) {
  const getTodayDateStr = () => {
    const d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().split('T')[0];
  };
  
  const [formData, setFormData] = useState({ 
    date: getTodayDateStr(), 
    branch: branches[0] || '', 
    type: 'income', 
    category: categories?.income?.[0] || '', 
    cups: '', 
    cash: '', 
    transfer: '', 
    detail: '' 
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    const total = (parseFloat(formData.cash) || 0) + (parseFloat(formData.transfer) || 0);
    if (total <= 0) return alert('กรุณากรอกจำนวนเงิน (เงินสด หรือ เงินโอน) ให้ถูกต้อง');
    
    addTransaction({ 
      id: Date.now().toString(), 
      ...formData, 
      cups: parseInt(formData.cups) || 0, 
      cash: parseFloat(formData.cash) || 0, 
      transfer: parseFloat(formData.transfer) || 0, 
      total 
    });
    
    // คืนค่าฟอร์มกลับเป็นค่าว่าง พร้อมตั้งวันที่เป็นปัจจุบันเสมอ
    setFormData({ 
      ...formData, 
      date: getTodayDateStr(), 
      cups: '', 
      cash: '', 
      transfer: '', 
      detail: '' 
    });
  };

  return (
    <div className="space-y-6 sm:space-y-8 animate-in slide-in-from-bottom-4 duration-500">
      <div className="bg-white rounded-2xl sm:rounded-[2rem] border border-slate-100 shadow-xl overflow-hidden">
        <div className="p-4 sm:p-6 flex items-center gap-3 text-white bg-blue-600">
          <Cloud size={20} className="sm:w-6 sm:h-6" />
          <h2 className="text-base sm:text-lg font-bold">บันทึกรายการใหม่ลงฐานข้อมูล Cloud</h2>
        </div>
        
        <form onSubmit={handleSubmit} className="p-5 sm:p-8 space-y-4 sm:space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 sm:gap-6">
            <div className="space-y-1.5 sm:space-y-2">
              <label className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">วันที่</label>
              <input required type="date" value={formData.date} onChange={e => setFormData({...formData, date: e.target.value})} className="w-full bg-slate-50 border-slate-200 rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2.5 sm:py-3 text-sm focus:ring-2 focus:ring-blue-500 transition-all outline-none" />
            </div>
            <div className="space-y-1.5 sm:space-y-2">
              <label className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">สาขา</label>
              <select value={formData.branch} onChange={e => setFormData({...formData, branch: e.target.value})} className="w-full bg-slate-50 border-slate-200 rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2.5 sm:py-3 text-sm focus:ring-2 focus:ring-blue-500 appearance-none outline-none">
                {branches.map(b => <option key={b} value={b}>{b}</option>)}
              </select>
            </div>
            <div className="space-y-1.5 sm:space-y-2">
              <label className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">ประเภท</label>
              <select value={formData.type} onChange={e => setFormData({...formData, type: e.target.value, category: categories[e.target.value]?.[0] || ''})} className={`w-full text-white font-bold rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2.5 sm:py-3 text-sm focus:ring-2 appearance-none transition-all outline-none ${formData.type === 'income' ? 'bg-emerald-500 focus:ring-emerald-500' : 'bg-red-500 focus:ring-red-500'}`}>
                <option value="income">รายรับ (ยอดขาย)</option>
                <option value="expense">รายจ่าย</option>
              </select>
            </div>
            <div className="space-y-1.5 sm:space-y-2">
              <label className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">หมวดหมู่</label>
              <select value={formData.category} onChange={e => setFormData({...formData, category: e.target.value})} className="w-full bg-slate-50 border-slate-200 rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2.5 sm:py-3 text-sm focus:ring-2 focus:ring-blue-500 appearance-none outline-none">
                {(categories[formData.type] || []).map(c => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 sm:gap-6 items-end">
            <div className="space-y-1.5 sm:space-y-2">
              <label className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">จำนวนแก้ว</label>
              <input type="number" placeholder="0" value={formData.cups} onChange={e => setFormData({...formData, cups: e.target.value})} className="w-full bg-slate-50 border-slate-200 rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2.5 sm:py-3 text-sm outline-none" />
            </div>
            <div className="space-y-1.5 sm:space-y-2">
              <label className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">เงินสด (บาท)</label>
              <input type="number" step="0.01" placeholder="0.00" value={formData.cash} onChange={e => setFormData({...formData, cash: e.target.value})} className="w-full bg-slate-50 border-slate-200 rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2.5 sm:py-3 text-sm outline-none" />
            </div>
            <div className="space-y-1.5 sm:space-y-2">
              <label className="text-[10px] sm:text-xs font-bold text-slate-500 uppercase tracking-wider">เงินโอน (บาท)</label>
              <input type="number" step="0.01" placeholder="0.00" value={formData.transfer} onChange={e => setFormData({...formData, transfer: e.target.value})} className="w-full bg-slate-50 border-slate-200 rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2.5 sm:py-3 text-sm outline-none" />
            </div>
            <button type="submit" className="w-full bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl sm:rounded-2xl px-6 sm:px-8 py-3 sm:py-4 text-sm transition-all shadow-lg shadow-blue-200 flex items-center justify-center gap-2 mt-2 md:mt-0">
              <Cloud size={18} /> บันทึกข้อมูล
            </button>
          </div>
          <div className="pt-2">
            <input type="text" placeholder="รายละเอียดเพิ่มเติม (ถ้ามี)..." value={formData.detail} onChange={e => setFormData({...formData, detail: e.target.value})} className="w-full bg-slate-50 border-slate-200 rounded-xl sm:rounded-2xl px-3 sm:px-4 py-2.5 sm:py-3 text-sm outline-none" />
          </div>
        </form>
      </div>

      <div className="bg-white rounded-2xl sm:rounded-[2rem] border border-slate-100 shadow-sm p-4 sm:p-8">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mb-6 sm:mb-8">
          <h3 className="font-bold text-slate-800 flex items-center gap-2 sm:gap-3 text-base sm:text-lg">
            <Database className="text-blue-600 w-5 h-5 sm:w-6 sm:h-6" />
            ประวัติรายการ ({transactions.length})
          </h3>
          <button onClick={onExportCSV} className="w-full sm:w-auto bg-emerald-50 text-emerald-600 font-bold px-4 sm:px-6 py-2 sm:py-2.5 rounded-xl sm:rounded-2xl text-xs flex items-center justify-center gap-2 hover:bg-emerald-100 transition-all border border-emerald-100">
            <Download size={14} /> EXPORT CSV
          </button>
        </div>

        <div className="overflow-x-auto rounded-xl border border-slate-50">
          <table className="w-full text-xs sm:text-sm whitespace-nowrap">
            <thead>
              <tr className="text-slate-400 uppercase text-[10px] tracking-[0.1em] sm:tracking-[0.2em] font-bold border-b border-slate-100 bg-slate-50/50">
                <th className="px-4 sm:px-6 py-3 sm:py-4 text-left">วันที่</th>
                <th className="px-4 sm:px-6 py-3 sm:py-4 text-left">สาขา/ประเภท</th>
                <th className="px-4 sm:px-6 py-3 sm:py-4 text-center">หมวดหมู่</th>
                <th className="px-4 sm:px-6 py-3 sm:py-4 text-right">ยอดเงิน</th>
                <th className="px-4 sm:px-6 py-3 sm:py-4 text-center">จัดการ</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50">
              {transactions.map((tx) => (
                <tr key={tx.id} className="hover:bg-slate-50 transition-colors group">
                  <td className="px-4 sm:px-6 py-4 sm:py-5 text-slate-600 font-medium">{tx.date.split('-').reverse().join('/')}</td>
                  <td className="px-4 sm:px-6 py-4 sm:py-5">
                    <div className="font-bold text-slate-800">{tx.branch}</div>
                    <div className={`text-[9px] sm:text-[10px] uppercase font-extrabold mt-0.5 ${tx.type === 'income' ? 'text-emerald-500' : 'text-red-500'}`}>
                      {tx.type === 'income' ? 'รายรับ' : 'รายจ่าย'}
                    </div>
                  </td>
                  <td className="px-4 sm:px-6 py-4 sm:py-5 text-center">
                    <span className="bg-slate-100 text-slate-600 px-2 sm:px-3 py-1 rounded-full text-[10px] sm:text-xs font-semibold">{tx.category}</span>
                  </td>
                  <td className={`px-4 sm:px-6 py-4 sm:py-5 text-right font-black text-base sm:text-lg ${tx.type === 'income' ? 'text-emerald-600' : 'text-red-500'}`}>
                    {tx.type === 'income' ? '+' : '-'}{tx.total.toLocaleString()}
                  </td>
                  <td className="px-4 sm:px-6 py-4 sm:py-5 text-center">
                    <button onClick={() => deleteTransaction(tx.id)} className="text-slate-300 hover:text-red-500 transition-all p-1.5 sm:p-2 rounded-lg sm:rounded-xl hover:bg-red-50">
                      <Trash2 size={16} className="sm:w-5 sm:h-5" />
                    </button>
                  </td>
                </tr>
              ))}
              {transactions.length === 0 && (
                <tr>
                  <td colSpan="5" className="px-6 py-10 text-center text-slate-400 font-medium">ยังไม่มีข้อมูลรายการ</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function CalendarView({ transactions, currentDate, setCurrentDate }) {
  const daysOfWeek = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];
  const monthNames = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];

  const calendarDays = useMemo(() => {
    const year = currentDate.getFullYear(); const month = currentDate.getMonth();
    const firstDay = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const dayData = {};
    transactions.forEach(tx => {
      const d = new Date(tx.date);
      if (d.getMonth() === month && d.getFullYear() === year) {
        const day = d.getDate();
        if (!dayData[day]) dayData[day] = { income: 0, expense: 0 };
        tx.type === 'income' ? dayData[day].income += tx.total : dayData[day].expense += tx.total;
      }
    });

    const days = [];
    for (let i = 0; i < firstDay; i++) days.push({ empty: true });
    for (let i = 1; i <= daysInMonth; i++) days.push({ day: i, data: dayData[i] || null, isToday: new Date().getDate() === i && new Date().getMonth() === month });
    while (days.length % 7 !== 0) days.push({ empty: true });
    return days;
  }, [currentDate, transactions]);

  return (
    <div className="bg-white rounded-2xl sm:rounded-[2.5rem] border border-slate-100 shadow-sm p-4 sm:p-8 animate-in fade-in duration-500">
      <div className="flex flex-col sm:flex-row justify-between items-center gap-4 sm:gap-6 mb-6 sm:mb-10">
        <h2 className="text-xl sm:text-2xl font-black text-slate-800 tracking-tight">ปฏิทินการเงิน</h2>
        <div className="flex items-center gap-1 sm:gap-2 bg-slate-50 p-1.5 sm:p-2 rounded-xl sm:rounded-2xl border border-slate-100 w-full sm:w-auto justify-between sm:justify-start">
          <button onClick={() => {const d=new Date(currentDate); d.setMonth(d.getMonth()-1); setCurrentDate(d)}} className="p-1.5 sm:p-2 hover:bg-white rounded-lg sm:rounded-xl transition-all shadow-sm group">
            <ChevronLeft size={18} className="text-slate-400 group-hover:text-blue-600 sm:w-5 sm:h-5" />
          </button>
          <span className="font-bold text-xs sm:text-sm w-28 sm:w-36 text-center text-blue-700">{monthNames[currentDate.getMonth()]} {currentDate.getFullYear() + 543}</span>
          <button onClick={() => {const d=new Date(currentDate); d.setMonth(d.getMonth()+1); setCurrentDate(d)}} className="p-1.5 sm:p-2 hover:bg-white rounded-lg sm:rounded-xl transition-all shadow-sm group">
            <ChevronRight size={18} className="text-slate-400 group-hover:text-blue-600 sm:w-5 sm:h-5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5 sm:gap-4">
        {daysOfWeek.map(d => <div key={d} className={`text-center py-1 sm:py-2 text-[10px] sm:text-xs font-black uppercase tracking-widest ${d === 'อา.' ? 'text-red-400' : 'text-slate-400'}`}>{d}</div>)}
        {calendarDays.map((cell, idx) => (
          <div key={idx} className={`aspect-square sm:aspect-auto sm:min-h-[120px] rounded-xl sm:rounded-3xl p-1.5 sm:p-3 flex flex-col border transition-all ${cell.empty ? 'bg-slate-50/50 border-transparent opacity-30' : cell.isToday ? 'bg-blue-50 border-blue-200 ring-1 sm:ring-2 ring-blue-100' : 'bg-white border-slate-50 hover:border-blue-100 hover:shadow-md'}`}>
            {!cell.empty && (
              <>
                <div className={`text-[10px] sm:text-sm font-bold mb-auto ${cell.isToday ? 'text-blue-600' : 'text-slate-400'}`}>{cell.day}</div>
                {cell.data && (
                  <div className="space-y-0.5 sm:space-y-1 mt-1 sm:mt-4">
                    {cell.data.income > 0 && <div className="text-[8px] sm:text-[9px] font-black text-emerald-600 bg-emerald-50 px-1 sm:px-1.5 py-0.5 rounded sm:rounded-lg flex justify-between"><span>+</span><span>{(cell.data.income/1000).toFixed(1)}k</span></div>}
                    {cell.data.expense > 0 && <div className="text-[8px] sm:text-[9px] font-black text-red-500 bg-red-50 px-1 sm:px-1.5 py-0.5 rounded sm:rounded-lg flex justify-between"><span>-</span><span>{(cell.data.expense/1000).toFixed(1)}k</span></div>}
                  </div>
                )}
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}

function CategoriesView({ categories, updateSettings }) {
  const [newCat, setNewCat] = useState({ type: 'income', name: '' });

  const handleAdd = async (e) => {
    e.preventDefault(); 
    if (!newCat.name.trim()) return;
    const newCats = { ...categories, [newCat.type]: [...(categories[newCat.type] || []), newCat.name.trim()] };
    await updateSettings({ categories: newCats });
    setNewCat({ ...newCat, name: '' });
  };
  
  const handleRemove = async (type, name) => {
    if(confirm(`ต้องการลบหมวดหมู่ "${name}" ใช่หรือไม่?`)) {
      const newCats = { ...categories, [type]: categories[type].filter(c => c !== name) };
      await updateSettings({ categories: newCats });
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 sm:gap-8 animate-in fade-in duration-500">
      <div className="bg-white p-6 sm:p-8 rounded-2xl sm:rounded-[2rem] border border-slate-100 shadow-sm">
        <h3 className="font-bold text-slate-800 mb-4 sm:mb-6 flex items-center gap-2 text-sm sm:text-base"><ArrowUpRight className="text-emerald-500 w-5 h-5" /> หมวดหมู่รายรับ</h3>
        <form onSubmit={handleAdd} className="flex gap-2 mb-6">
          <input type="text" placeholder="ชื่อหมวดหมู่..." value={newCat.name} onChange={e => setNewCat({type: 'income', name: e.target.value})} className="flex-1 bg-slate-50 border-slate-200 rounded-xl px-4 py-2 sm:py-2.5 text-sm outline-none focus:ring-2 focus:ring-emerald-100" />
          <button type="submit" className="bg-blue-600 text-white px-4 rounded-xl hover:bg-blue-700 transition-colors"><Plus size={20}/></button>
        </form>
        <div className="flex flex-wrap gap-2">
          {(categories.income || []).map(c => (
            <span key={c} className="bg-emerald-50 text-emerald-700 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl text-[10px] sm:text-xs font-bold border border-emerald-100 flex items-center gap-1.5 sm:gap-2">
              {c}
              <button onClick={() => handleRemove('income', c)} className="text-emerald-300 hover:text-emerald-600 p-0.5"><Trash2 size={12}/></button>
            </span>
          ))}
        </div>
      </div>
      <div className="bg-white p-6 sm:p-8 rounded-2xl sm:rounded-[2rem] border border-slate-100 shadow-sm">
        <h3 className="font-bold text-slate-800 mb-4 sm:mb-6 flex items-center gap-2 text-sm sm:text-base"><ArrowDownRight className="text-red-500 w-5 h-5" /> หมวดหมู่รายจ่าย</h3>
        <form onSubmit={handleAdd} className="flex gap-2 mb-6">
          <input type="text" placeholder="ชื่อหมวดหมู่..." value={newCat.name} onChange={e => setNewCat({type: 'expense', name: e.target.value})} className="flex-1 bg-slate-50 border-slate-200 rounded-xl px-4 py-2 sm:py-2.5 text-sm outline-none focus:ring-2 focus:ring-red-100" />
          <button type="submit" className="bg-blue-600 text-white px-4 rounded-xl hover:bg-blue-700 transition-colors"><Plus size={20}/></button>
        </form>
        <div className="flex flex-wrap gap-2">
          {(categories.expense || []).map(c => (
            <span key={c} className="bg-red-50 text-red-700 px-3 sm:px-4 py-1.5 sm:py-2 rounded-xl sm:rounded-2xl text-[10px] sm:text-xs font-bold border border-red-100 flex items-center gap-1.5 sm:gap-2">
              {c}
              <button onClick={() => handleRemove('expense', c)} className="text-red-300 hover:text-red-600 p-0.5"><Trash2 size={12}/></button>
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}

function InventoryView({ inventory, onAdd, onUpdate, onDelete }) {
  const [newItem, setNewItem] = useState({ name: '', amount: '', unit: '', min: '' });

  const handleAddSubmit = async (e) => {
    e.preventDefault(); 
    if (!newItem.name) return;
    const itemData = { id: Date.now().toString(), ...newItem, amount: parseFloat(newItem.amount)||0, min: parseFloat(newItem.min)||0 };
    await onAdd(itemData);
    setNewItem({ name: '', amount: '', unit: '', min: '' });
  };

  return (
    <div className="bg-white p-4 sm:p-8 rounded-2xl sm:rounded-[2rem] border border-slate-100 shadow-sm animate-in fade-in duration-500">
      <form onSubmit={handleAddSubmit} className="grid grid-cols-2 md:grid-cols-5 gap-3 sm:gap-4 mb-8 sm:mb-10">
        <input required placeholder="ชื่อวัตถุดิบ" value={newItem.name} onChange={e=>setNewItem({...newItem, name:e.target.value})} className="col-span-2 md:col-span-1 bg-slate-50 border-slate-200 rounded-xl px-3 sm:px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-100" />
        <input type="number" placeholder="จำนวน" value={newItem.amount} onChange={e=>setNewItem({...newItem, amount:e.target.value})} className="bg-slate-50 border-slate-200 rounded-xl px-3 sm:px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-100" />
        <input placeholder="หน่วย" value={newItem.unit} onChange={e=>setNewItem({...newItem, unit:e.target.value})} className="bg-slate-50 border-slate-200 rounded-xl px-3 sm:px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-100" />
        <input type="number" placeholder="ขั้นต่ำ" value={newItem.min} onChange={e=>setNewItem({...newItem, min:e.target.value})} className="bg-slate-50 border-slate-200 rounded-xl px-3 sm:px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-100" />
        <button type="submit" className={`col-span-2 md:col-span-1 bg-blue-600 text-white rounded-xl font-bold text-xs uppercase tracking-widest transition-all flex items-center justify-center gap-2 py-3 hover:bg-blue-700`}>
          <Cloud size={14}/> เพิ่มสต๊อก
        </button>
      </form>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
        {inventory.map(item => (
          <div key={item.id} className={`p-5 sm:p-6 rounded-2xl sm:rounded-3xl border transition-all ${item.amount <= item.min ? 'bg-red-50 border-red-100 shadow-lg shadow-red-50' : 'bg-white border-slate-100'}`}>
            <h4 className="font-bold text-slate-800 mb-3 sm:mb-4 text-sm sm:text-base truncate">{item.name}</h4>
            <div className="flex justify-between items-end mb-4">
              <div>
                <div className={`text-2xl sm:text-3xl font-black leading-none ${item.amount <= item.min ? 'text-red-600' : 'text-blue-600'}`}>{item.amount}</div>
                <div className="text-[9px] sm:text-[10px] text-slate-400 uppercase font-bold tracking-widest mt-1">{item.unit} Remaining</div>
              </div>
              {item.amount <= item.min && <AlertCircle className="text-red-500 animate-bounce" size={20} />}
            </div>
            <div className="flex gap-2 border-t border-slate-100 pt-3 sm:pt-4">
               <button onClick={() => onUpdate(item, -1)} className="flex-1 bg-slate-100 py-1.5 rounded-lg font-bold text-slate-600 hover:bg-slate-200">-</button>
               <button onClick={() => onUpdate(item, 1)} className="flex-1 bg-blue-50 text-blue-600 py-1.5 rounded-lg font-bold hover:bg-blue-100">+</button>
               <button onClick={() => onDelete(item.id)} className="w-10 sm:w-12 bg-red-50 text-red-500 rounded-lg flex items-center justify-center hover:bg-red-100"><Trash2 size={14}/></button>
            </div>
          </div>
        ))}
        {inventory.length === 0 && (
          <div className="col-span-full py-10 text-center text-slate-400 text-sm">ยังไม่มีรายการวัตถุดิบในสต๊อก</div>
        )}
      </div>
    </div>
  );
}

// แยก Component Input สำหรับช่องกรอกงบประมาณ เพื่อป้องกัน Database ถูกยิงรัวๆ เวลากำลังพิมพ์
function BudgetItem({ cat, initialLimit, spent, percent, budgets, updateSettings }) {
  const [localLimit, setLocalLimit] = useState(initialLimit);

  // Sync กับฐานข้อมูลเฉพาะตอนแรกหรือเมื่อมีการโหลดค่ามาใหม่
  useEffect(() => {
    setLocalLimit(initialLimit);
  }, [initialLimit]);

  // เซฟลง Database เมื่อเอาเมาส์คลิกออกจากช่องพิมพ์เท่านั้น (onBlur)
  const handleBlur = async () => {
    const val = parseFloat(localLimit) || 0;
    if (val !== initialLimit) {
      await updateSettings({ budgets: { ...budgets, [cat]: val } });
    }
  };

  return (
    <div className="bg-white p-6 sm:p-8 rounded-2xl sm:rounded-[2rem] border border-slate-100 shadow-sm group">
      <div className="flex justify-between items-center mb-4 sm:mb-6">
        <h3 className="font-bold text-slate-800 text-sm sm:text-base truncate pr-2">{cat}</h3>
        <input 
          type="number" 
          placeholder="Set Limit" 
          value={localLimit || ''} 
          onChange={(e) => setLocalLimit(e.target.value)} 
          onBlur={handleBlur}
          className="w-20 sm:w-24 bg-slate-50 border-transparent rounded-lg px-2 py-1.5 text-xs text-right font-bold focus:bg-white focus:border-blue-200 focus:ring-2 focus:ring-blue-100 outline-none transition-all shrink-0" 
        />
      </div>
      <div className="flex justify-between text-[9px] sm:text-[10px] font-black uppercase tracking-widest mb-2">
        <span className="text-slate-400">Spent: {formatCurrency(spent)}</span>
        <span className={spent > initialLimit && initialLimit > 0 ? 'text-red-500' : 'text-slate-400'}>
          {initialLimit > 0 ? `${percent.toFixed(0)}%` : 'No Budget'}
        </span>
      </div>
      <div className="h-2 sm:h-3 w-full bg-slate-50 rounded-full overflow-hidden border border-slate-100">
        <div className={`h-full transition-all duration-1000 ${spent > initialLimit && initialLimit > 0 ? 'bg-red-500' : 'bg-blue-600'}`} style={{ width: `${initialLimit > 0 ? percent : 0}%` }}></div>
      </div>
    </div>
  );
}

function BudgetView({ budgets, updateSettings, categories, transactions, currentDate }) {
  const currentMonth = currentDate.getMonth(); const currentYear = currentDate.getFullYear();
  const spentByCat = useMemo(() => {
    const data = {};
    transactions.filter(tx => tx.type === 'expense' && new Date(tx.date).getMonth() === currentMonth && new Date(tx.date).getFullYear() === currentYear)
      .forEach(tx => data[tx.category] = (data[tx.category] || 0) + tx.total);
    return data;
  }, [transactions, currentMonth, currentYear]);

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-8 animate-in fade-in duration-500">
      {(categories.expense || []).map(cat => {
        const initialLimit = budgets[cat] || 0; 
        const spent = spentByCat[cat] || 0;
        const percent = initialLimit > 0 ? Math.min(100, (spent/initialLimit)*100) : 0;
        return (
          <BudgetItem 
            key={cat} 
            cat={cat} 
            initialLimit={initialLimit} 
            spent={spent} 
            percent={percent} 
            budgets={budgets} 
            updateSettings={updateSettings} 
          />
        );
      })}
    </div>
  );
}

function SettingsView({ updateSettings, branches, onExportCSV, onClearData }) {
  const [newBranch, setNewBranch] = useState('');
  
  const handleAddBranch = async (e) => {
    e.preventDefault();
    if(!newBranch.trim()) return;
    if(branches.includes(newBranch.trim())) return alert('มีสาขานี้อยู่แล้ว');
    await updateSettings({ branches: [...branches, newBranch.trim()] });
    setNewBranch('');
  }
  const handleRemoveBranch = async (b) => {
    if (branches.length <= 1) return alert('ต้องมีอย่างน้อย 1 สาขาในระบบ');
    await updateSettings({ branches: branches.filter(item=>item!==b) });
  }

  return (
    <div className="max-w-3xl mx-auto space-y-6 sm:space-y-8 animate-in fade-in duration-500">
      <div className="bg-white p-6 sm:p-8 rounded-2xl sm:rounded-[2rem] border border-slate-100 shadow-sm">
        <h3 className="font-bold text-slate-800 mb-4 sm:mb-6 flex items-center gap-2 text-sm sm:text-base"><Store className="text-blue-600 w-5 h-5" /> สาขาของร้าน</h3>
        <form onSubmit={handleAddBranch} className="flex gap-2 mb-6">
          <input type="text" placeholder="ชื่อสาขาใหม่..." value={newBranch} onChange={e=>setNewBranch(e.target.value)} className="flex-1 bg-slate-50 border-slate-200 rounded-xl px-4 py-2.5 text-sm outline-none focus:ring-2 focus:ring-blue-100" />
          <button type="submit" className="bg-blue-600 text-white px-5 sm:px-6 py-2.5 rounded-xl text-xs sm:text-sm font-bold hover:bg-blue-700 transition-all">เพิ่มสาขา</button>
        </form>
        <div className="space-y-2">
          {branches.map(b => (
            <div key={b} className="flex justify-between items-center bg-slate-50 px-4 sm:px-6 py-3 sm:py-3.5 rounded-xl sm:rounded-2xl border border-slate-100 hover:border-slate-200 transition-colors">
              <span className="font-bold text-slate-700 text-sm">{b}</span>
              <button onClick={() => handleRemoveBranch(b)} className="text-slate-300 hover:text-red-500 p-1 sm:p-0"><Trash2 size={16}/></button>
            </div>
          ))}
        </div>
      </div>
      <div className="bg-white p-6 sm:p-8 rounded-2xl sm:rounded-[2rem] border border-slate-100 shadow-sm">
        <h3 className="font-bold text-slate-800 mb-4 sm:mb-6 flex items-center gap-2 text-sm sm:text-base"><Database className="text-blue-600 w-5 h-5" /> จัดการข้อมูล</h3>
        <div className="grid grid-cols-1 gap-4">
          <button onClick={onExportCSV} className="w-full bg-emerald-600 text-white py-3.5 sm:py-4 rounded-xl sm:rounded-2xl text-sm sm:text-base font-bold flex items-center justify-center gap-2 sm:gap-3 hover:bg-emerald-700 transition-all shadow-md shadow-emerald-100">
            <Download size={18} /> ดาวน์โหลดรายงาน CSV
          </button>
        </div>
      </div>
      <button onClick={onClearData} className="w-full py-3.5 sm:py-4 text-red-500 text-sm sm:text-base font-bold hover:bg-red-50 rounded-xl sm:rounded-2xl transition-all border border-transparent hover:border-red-100">
        ล้างข้อมูลระบบทั้งหมด (Clear All Cloud Data)
      </button>
    </div>
  );
}