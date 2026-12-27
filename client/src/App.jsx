import { useEffect, useState } from 'react';
import {
  BookOpenCheck,
  Building2,
  CalendarDays,
  GraduationCap,
  LogOut,
  Menu,
  PackageSearch,
  ShieldCheck,
  UserCheck,
  Wrench,
  X,
} from 'lucide-react';
import CampusFix from './components/CampusFix.jsx';
import ClassScout from './components/ClassScout.jsx';

const MODULES = [
  {
    id: 'campusfix',
    name: 'CampusFix',
    tagline: 'Campus Issue Reporting',
    description: 'Report maintenance, Wi-Fi, lab equipment, and hostel facility issues with live tracking.',
    icon: Wrench,
    accent: 'bg-amber-50 text-amber-700 border-amber-200',
  },
  {
    id: 'classscout',
    name: 'ClassScout',
    tagline: 'Classroom & Lab Availability',
    description: 'Check real-time free classrooms, seminar halls, and computer labs across campus blocks.',
    icon: Building2,
    accent: 'bg-sky-50 text-sky-700 border-sky-200',
  },
  {
    id: 'findit',
    name: 'FindIt',
    tagline: 'Lost & Found',
    description: 'Post lost items, browse found belongings at campus security desks, and claim them safely.',
    icon: PackageSearch,
    accent: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  },
  {
    id: 'eventsphere',
    name: 'EventSphere',
    tagline: 'Event Management',
    description: 'Discover hackathons, club fests, workshops, and RSVP with instant campus pass QR codes.',
    icon: CalendarDays,
    accent: 'bg-violet-50 text-violet-700 border-violet-200',
  },
  {
    id: 'studysync',
    name: 'StudySync',
    tagline: 'Academic Planning',
    description: 'Organize semester timetables, assignment deadlines, exam schedules, and study groups.',
    icon: BookOpenCheck,
    accent: 'bg-rose-50 text-rose-700 border-rose-200',
  },
];

async function apiRequest(path, options = {}) {
  const token = localStorage.getItem('cc_token');
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...options.headers,
  };
  const res = await fetch(path, { ...options, headers });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.error || 'Request failed');
  }
  return data;
}

function AuthScreen({ onSuccess }) {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [studentId, setStudentId] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const endpoint = mode === 'login' ? '/api/auth/login' : '/api/auth/register';
      const payload =
        mode === 'login' ? { email, password } : { name, email, password, studentId };
      const data = await apiRequest(endpoint, {
        method: 'POST',
        body: JSON.stringify(payload),
      });
      localStorage.setItem('cc_token', data.token);
      onSuccess(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  function fillDemo(demoEmail, demoPassword) {
    setMode('login');
    setEmail(demoEmail);
    setPassword(demoPassword);
    setError('');
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-slate-200 p-6 sm:p-8">
        <div className="flex items-center gap-3 mb-6">
          <div className="h-10 w-10 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
            <GraduationCap className="h-6 w-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900">CampusConnect</h1>
            <p className="text-xs text-slate-500">Smart College Student Portal</p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1 bg-slate-100 p-1 rounded-xl mb-6">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError('');
            }}
            className={`py-2 text-sm font-medium rounded-lg transition ${
              mode === 'login'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError('');
            }}
            className={`py-2 text-sm font-medium rounded-lg transition ${
              mode === 'register'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Student Register
          </button>
        </div>

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {mode === 'register' && (
            <>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Full Name</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Priya Verma"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">
                  Student ID <span className="text-slate-400 font-normal">(optional)</span>
                </label>
                <input
                  type="text"
                  value={studentId}
                  onChange={(e) => setStudentId(e.target.value)}
                  placeholder="STU2026042"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">College Email</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@campus.edu"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Password</label>
            <input
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition"
          >
            {loading
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In to Portal'
                : 'Create Student Account'}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-200">
          <p className="text-xs font-medium text-slate-500 mb-2">Quick Demo Logins</p>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => fillDemo('student@campus.edu', 'Student@123')}
              className="rounded-lg border border-slate-200 px-3 py-2 text-left hover:bg-slate-50 transition"
            >
              <div className="text-xs font-semibold text-slate-800">Demo Student</div>
              <div className="text-[11px] text-slate-500 truncate">student@campus.edu</div>
            </button>
            <button
              type="button"
              onClick={() => fillDemo('admin@campus.edu', 'Admin@123')}
              className="rounded-lg border border-slate-200 px-3 py-2 text-left hover:bg-slate-50 transition"
            >
              <div className="text-xs font-semibold text-slate-800">Demo Admin</div>
              <div className="text-[11px] text-slate-500 truncate">admin@campus.edu</div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

function Dashboard({ user, onLogout }) {
  const [activeId, setActiveId] = useState(MODULES[0].id);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [adminUsers, setAdminUsers] = useState(null);
  const [adminError, setAdminError] = useState('');

  const activeModule = MODULES.find((m) => m.id === activeId) || MODULES[0];
  const ActiveIcon = activeModule.icon;

  useEffect(() => {
    if (user.role === 'admin') {
      apiRequest('/api/admin/users')
        .then((data) => setAdminUsers(data.users))
        .catch((err) => setAdminError(err.message));
    }
  }, [user.role]);

  return (
    <div className="min-h-screen flex bg-slate-50">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-slate-900/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-30 w-64 bg-white border-r border-slate-200 flex flex-col transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-slate-900 leading-tight">CampusConnect</div>
              <div className="text-[11px] text-slate-500">Student Portal</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1 text-slate-500 hover:text-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Modules
          </div>
          {MODULES.map((mod) => {
            const Icon = mod.icon;
            const isActive = mod.id === activeId;
            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => {
                  setActiveId(mod.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                  isActive
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{mod.name}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-200">
          <div className="rounded-xl bg-slate-50 p-3 mb-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-slate-900 truncate">{user.name}</span>
              <span
                className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold uppercase ${
                  user.role === 'admin'
                    ? 'bg-indigo-100 text-indigo-700'
                    : 'bg-emerald-100 text-emerald-700'
                }`}
              >
                {user.role === 'admin' ? (
                  <ShieldCheck className="h-3 w-3" />
                ) : (
                  <UserCheck className="h-3 w-3" />
                )}
                {user.role}
              </span>
            </div>
            <div className="text-xs text-slate-500 truncate mt-0.5">{user.email}</div>
            {user.student_id && (
              <div className="text-[11px] text-slate-400 mt-1">ID: {user.student_id}</div>
            )}
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-200 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 transition"
          >
            <LogOut className="h-4 w-4" />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <h2 className="text-base sm:text-lg font-semibold text-slate-900">
                {activeModule.name}
              </h2>
              <p className="text-xs text-slate-500 hidden sm:block">{activeModule.tagline}</p>
            </div>
          </div>
          <div className="text-xs text-slate-500">
            Signed in as <span className="font-semibold text-slate-800">{user.name}</span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-5xl w-full mx-auto space-y-6">
          {activeModule.id === 'campusfix' ? (
            <CampusFix user={user} apiRequest={apiRequest} />
          ) : activeModule.id === 'classscout' ? (
            <ClassScout user={user} apiRequest={apiRequest} />
          ) : (
            <section className="bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-2xs">
              <div className="flex items-start gap-4">
                <div className={`p-3 rounded-xl border ${activeModule.accent}`}>
                  <ActiveIcon className="h-6 w-6" />
                </div>
                <div className="space-y-1">
                  <div className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-600">
                    Module Placeholder
                  </div>
                  <h3 className="text-xl font-bold text-slate-900">{activeModule.name}</h3>
                  <p className="text-sm text-slate-600 max-w-2xl">{activeModule.description}</p>
                </div>
              </div>
              <div className="mt-6 rounded-xl border border-dashed border-slate-300 bg-slate-50 p-6 text-center text-sm text-slate-500">
                {activeModule.name} workspace is ready to be built here.
              </div>
            </section>
          )}

          {user.role === 'admin' && (
            <section className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900">
                    Admin Directory (Server-Verified Role Access)
                  </h4>
                  <p className="text-xs text-slate-500">
                    Loaded from <code>/api/admin/users</code> (restricted to admin role)
                  </p>
                </div>
              </div>
              {adminError ? (
                <div className="text-sm text-red-600">{adminError}</div>
              ) : adminUsers ? (
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 text-xs text-slate-500">
                        <th className="py-2 pr-4">Name</th>
                        <th className="py-2 pr-4">Email</th>
                        <th className="py-2 pr-4">ID</th>
                        <th className="py-2">Role</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {adminUsers.map((u) => (
                        <tr key={u.id}>
                          <td className="py-2 pr-4 font-medium text-slate-900">{u.name}</td>
                          <td className="py-2 pr-4 text-slate-600">{u.email}</td>
                          <td className="py-2 pr-4 text-slate-500">{u.student_id || '—'}</td>
                          <td className="py-2">
                            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                              {u.role}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="text-sm text-slate-500">Loading directory...</div>
              )}
            </section>
          )}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('cc_token');
    if (!token) {
      setChecking(false);
      return;
    }
    apiRequest('/api/auth/me')
      .then((data) => setUser(data.user))
      .catch(() => localStorage.removeItem('cc_token'))
      .finally(() => setChecking(false));
  }, []);

  function handleLogout() {
    localStorage.removeItem('cc_token');
    setUser(null);
  }

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 text-sm text-slate-500">
        Loading CampusConnect...
      </div>
    );
  }

  if (!user) {
    return <AuthScreen onSuccess={setUser} />;
  }

  return <Dashboard user={user} onLogout={handleLogout} />;
}
