import { useEffect, useState } from 'react';
import {
  BookOpenCheck,
  Building2,
  CalendarDays,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  PackageSearch,
  ShieldCheck,
  UserCheck,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import CampusFix from './components/CampusFix.jsx';
import ClassScout from './components/ClassScout.jsx';
import FindIt from './components/FindIt.jsx';
import EventSphere from './components/EventSphere.jsx';
import StudySync from './components/StudySync.jsx';
import FreePeriodAssistant from './components/FreePeriodAssistant.jsx';
import AdminStudents from './components/AdminStudents.jsx';
import AdminOverview from './components/AdminOverview.jsx';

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
  const isFormData = options.body instanceof FormData;
  const headers = {
    ...(isFormData ? {} : { 'Content-Type': 'application/json' }),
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

function AuthScreen({ portal, onSuccess, onNavigate }) {
  const isAdminPortal = portal === 'admin';
  const [mode, setMode] = useState('login');
  const [colleges, setColleges] = useState([]);
  const [collegeId, setCollegeId] = useState('');
  const [collegeQuery, setCollegeQuery] = useState('');
  const [collegeOpen, setCollegeOpen] = useState(false);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [studentId, setStudentId] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    apiRequest('/api/colleges')
      .then((data) => setColleges(data.colleges || []))
      .catch(() => setColleges([]));
  }, []);

  const filteredColleges = colleges.filter((c) =>
    c.name.toLowerCase().includes(collegeQuery.trim().toLowerCase())
  );

  async function handleSubmit(e) {
    e.preventDefault();
    if (!collegeId) {
      setError('Please select a college from the list');
      return;
    }
    setError('');
    setLoading(true);
    try {
      const endpoint =
        !isAdminPortal && mode === 'register' ? '/api/auth/register' : '/api/auth/login';
      const payload =
        !isAdminPortal && mode === 'register'
          ? { name, email, password, studentId, collegeId: Number(collegeId) }
          : { email, password, collegeId: Number(collegeId), portal };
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

  function fillDemo(demoEmail, demoPassword, collegeCode) {
    setMode('login');
    setEmail(demoEmail);
    setPassword(demoPassword);
    const match = colleges.find((c) => c.code === collegeCode);
    if (match) {
      setCollegeId(String(match.id));
      setCollegeQuery(match.name);
      setCollegeOpen(false);
    }
    setError('');
  }

  return (
    <div
      className={`min-h-screen flex items-center justify-center p-4 ${
        isAdminPortal ? 'bg-slate-900' : 'bg-slate-100'
      }`}
    >
      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-slate-200 p-6 sm:p-8">
        <div className="flex items-center justify-between gap-3 mb-6">
          <div className="flex items-center gap-3">
            <div
              className={`h-10 w-10 rounded-xl text-white flex items-center justify-center ${
                isAdminPortal ? 'bg-teal-600' : 'bg-indigo-600'
              }`}
            >
              {isAdminPortal ? (
                <ShieldCheck className="h-6 w-6" />
              ) : (
                <GraduationCap className="h-6 w-6" />
              )}
            </div>
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                {isAdminPortal ? 'CampusConnect Admin' : 'CampusConnect'}
              </h1>
              <p className="text-xs text-slate-500">
                {isAdminPortal ? 'College Administration Login' : 'Smart College Student Portal'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate(isAdminPortal ? '/' : '/admin')}
            className={`text-xs font-semibold hover:underline ${
              isAdminPortal ? 'text-teal-700' : 'text-indigo-600'
            }`}
          >
            {isAdminPortal ? '← Student Portal' : 'Admin Login →'}
          </button>
        </div>

        {!isAdminPortal && (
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
        )}

        {error && (
          <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="relative">
            <label className="block text-sm font-medium text-slate-700 mb-1">
              Select College
            </label>
            <input
              type="text"
              required
              value={collegeQuery}
              onFocus={() => setCollegeOpen(true)}
              onBlur={() => setTimeout(() => setCollegeOpen(false), 150)}
              onChange={(e) => {
                setCollegeQuery(e.target.value);
                setCollegeId('');
                setCollegeOpen(true);
              }}
              placeholder="Search and select your college..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
            {collegeOpen && (
              <div className="absolute z-20 mt-1 w-full rounded-lg border border-slate-200 bg-white shadow-md max-h-48 overflow-y-auto">
                {filteredColleges.length === 0 ? (
                  <div className="px-3 py-2 text-xs text-slate-400">No matching college</div>
                ) : (
                  filteredColleges.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onMouseDown={() => {
                        setCollegeId(String(c.id));
                        setCollegeQuery(c.name);
                        setCollegeOpen(false);
                      }}
                      className={`w-full text-left px-3 py-2 text-sm hover:bg-indigo-50 transition ${
                        collegeId === String(c.id)
                          ? 'bg-indigo-50 text-indigo-700 font-medium'
                          : 'text-slate-700'
                      }`}
                    >
                      {c.name}
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          {!isAdminPortal && mode === 'register' && (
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
            className={`w-full rounded-lg py-2.5 text-sm font-semibold text-white disabled:opacity-60 transition ${
              isAdminPortal
                ? 'bg-teal-600 hover:bg-teal-700'
                : 'bg-indigo-600 hover:bg-indigo-700'
            }`}
          >
            {loading
              ? 'Please wait...'
              : isAdminPortal
                ? 'Sign In to Admin Portal'
                : mode === 'login'
                  ? 'Sign In to Portal'
                  : 'Create Student Account'}
          </button>
        </form>

        <div className="mt-6 pt-5 border-t border-slate-200">
          <p className="text-xs font-medium text-slate-500 mb-2">
            {isAdminPortal ? 'Demo College Admins' : 'Quick Demo Student'}
          </p>
          {isAdminPortal ? (
            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                onClick={() => fillDemo('admin@srinivas.demo', 'Admin@123', 'srinivas')}
                className="rounded-lg border border-slate-200 px-3 py-2 text-left hover:bg-slate-50 transition"
              >
                <div className="text-xs font-semibold text-slate-800">
                  Srinivas Institute of Technology
                </div>
                <div className="text-[11px] text-slate-500">admin@srinivas.demo</div>
              </button>
              <button
                type="button"
                onClick={() => fillDemo('admin@sahyadri.demo', 'Admin@123', 'sahyadri')}
                className="rounded-lg border border-slate-200 px-3 py-2 text-left hover:bg-slate-50 transition"
              >
                <div className="text-xs font-semibold text-slate-800">
                  Sahyadri College of Engineering and Management
                </div>
                <div className="text-[11px] text-slate-500">admin@sahyadri.demo</div>
              </button>
              <button
                type="button"
                onClick={() => fillDemo('admin@stjoseph.demo', 'Admin@123', 'stjoseph')}
                className="rounded-lg border border-slate-200 px-3 py-2 text-left hover:bg-slate-50 transition"
              >
                <div className="text-xs font-semibold text-slate-800">
                  St Joseph Engineering College
                </div>
                <div className="text-[11px] text-slate-500">admin@stjoseph.demo</div>
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => fillDemo('student@campus.edu', 'Student@123', 'srinivas')}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-left hover:bg-slate-50 transition"
            >
              <div className="text-xs font-semibold text-slate-800">Demo Student (Srinivas)</div>
              <div className="text-[11px] text-slate-500">student@campus.edu</div>
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

function CollegeSelectScreen({ user, onSelected, onLogout }) {
  const [colleges, setColleges] = useState([]);
  const [selectedId, setSelectedId] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    apiRequest('/api/colleges')
      .then((data) => {
        setColleges(data.colleges);
        if (data.colleges.length > 0) setSelectedId(String(data.colleges[0].id));
      })
      .catch((err) => setError(err.message));
  }, []);

  async function handleConfirm(e) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const data = await apiRequest('/api/auth/select-college', {
        method: 'POST',
        body: JSON.stringify({ collegeId: Number(selectedId) }),
      });
      onSelected(data.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-md bg-white rounded-2xl shadow-sm border border-slate-200 p-6 sm:p-8 space-y-5">
        <div>
          <h2 className="text-xl font-bold text-slate-900">Select Your College</h2>
          <p className="text-xs text-slate-500 mt-1">
            Signed in as {user.name}. Choose your college to continue—this cannot be changed later.
          </p>
        </div>

        {error && (
          <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleConfirm} className="space-y-4">
          <div className="space-y-2">
            {colleges.map((c) => (
              <label
                key={c.id}
                className={`flex items-center gap-3 rounded-xl border p-3 cursor-pointer transition ${
                  selectedId === String(c.id)
                    ? 'border-indigo-600 bg-indigo-50/50'
                    : 'border-slate-200 hover:bg-slate-50'
                }`}
              >
                <input
                  type="radio"
                  name="college"
                  value={String(c.id)}
                  checked={selectedId === String(c.id)}
                  onChange={(e) => setSelectedId(e.target.value)}
                />
                <span className="text-sm font-medium text-slate-900">{c.name}</span>
              </label>
            ))}
          </div>

          <button
            type="submit"
            disabled={saving || !selectedId}
            className="w-full rounded-lg bg-indigo-600 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 transition"
          >
            {saving ? 'Saving...' : 'Confirm College'}
          </button>
        </form>

        <button
          type="button"
          onClick={onLogout}
          className="w-full text-xs text-slate-500 hover:text-slate-800"
        >
          Sign out
        </button>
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
          {user.role === 'admin' && (
            <>
              <div className="px-3 pt-4 pb-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Admin
              </div>
              <button
                type="button"
                onClick={() => {
                  setActiveId('students');
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                  activeId === 'students'
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Users className="h-4 w-4 shrink-0" />
                <span>Students</span>
              </button>
            </>
          )}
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
                {activeId === 'students' ? 'Students' : activeModule.name}
              </h2>
              <p className="text-xs text-slate-500 hidden sm:block">
                {user.college_name || 'CampusConnect'} •{' '}
                {activeId === 'students' ? 'Logged-in Students Directory' : activeModule.tagline}
              </p>
            </div>
          </div>
          <div className="text-xs text-slate-500">
            Signed in as <span className="font-semibold text-slate-800">{user.name}</span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-5xl w-full mx-auto space-y-6">
          {user.role === 'student' && <FreePeriodAssistant apiRequest={apiRequest} />}
          {activeId === 'students' && user.role === 'admin' ? (
            <AdminStudents apiRequest={apiRequest} />
          ) : activeModule.id === 'campusfix' ? (
            <CampusFix user={user} apiRequest={apiRequest} />
          ) : activeModule.id === 'classscout' ? (
            <ClassScout user={user} apiRequest={apiRequest} />
          ) : activeModule.id === 'findit' ? (
            <FindIt user={user} apiRequest={apiRequest} />
          ) : activeModule.id === 'eventsphere' ? (
            <EventSphere user={user} apiRequest={apiRequest} />
          ) : (
            <StudySync user={user} apiRequest={apiRequest} />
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

const ADMIN_TABS = [
  { id: 'overview', name: 'Overview', icon: LayoutDashboard },
  { id: 'students', name: 'Students', icon: Users },
  { id: 'campusfix', name: 'CampusFix', icon: Wrench },
  { id: 'classscout', name: 'ClassScout', icon: Building2 },
  { id: 'findit', name: 'FindIt', icon: PackageSearch },
  { id: 'eventsphere', name: 'EventSphere', icon: CalendarDays },
  { id: 'announcements', name: 'Announcements', icon: Megaphone },
];

function AdminDashboard({ user, onLogout }) {
  const [activeId, setActiveId] = useState('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const activeTab = ADMIN_TABS.find((t) => t.id === activeId) || ADMIN_TABS[0];

  return (
    <div className="min-h-screen flex bg-slate-100">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-slate-900/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-30 w-64 bg-slate-900 text-slate-100 flex flex-col transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="h-16 px-5 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-teal-600 text-white flex items-center justify-center">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <div className="text-sm font-bold text-white leading-tight">CampusConnect</div>
              <div className="text-[11px] text-teal-400">Admin Portal</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="lg:hidden p-1 text-slate-400 hover:text-white"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
          <div className="px-3 py-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Management
          </div>
          {ADMIN_TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = tab.id === activeId;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveId(tab.id);
                  setSidebarOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition ${
                  isActive
                    ? 'bg-teal-600 text-white'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{tab.name}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-slate-800">
          <div className="rounded-xl bg-slate-800 p-3 mb-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-semibold text-white truncate">{user.name}</span>
              <span className="inline-flex items-center gap-1 rounded-full bg-teal-500/20 text-teal-300 px-2 py-0.5 text-[11px] font-semibold uppercase">
                admin
              </span>
            </div>
            <div className="text-xs text-slate-400 truncate mt-0.5">{user.email}</div>
            {user.college_name && (
              <div className="text-[11px] text-teal-400 truncate mt-1">{user.college_name}</div>
            )}
          </div>
          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-slate-700 py-2 text-sm font-medium text-slate-200 hover:bg-slate-800 transition"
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
                {activeTab.name}
              </h2>
              <p className="text-xs text-teal-700 font-medium hidden sm:block">
                {user.college_name}
              </p>
            </div>
          </div>
          <div className="text-xs text-slate-500">
            Admin: <span className="font-semibold text-slate-800">{user.name}</span>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 max-w-5xl w-full mx-auto space-y-6">
          {activeId === 'overview' && (
            <AdminOverview user={user} apiRequest={apiRequest} onNavigate={setActiveId} />
          )}
          {activeId === 'students' && <AdminStudents apiRequest={apiRequest} />}
          {activeId === 'campusfix' && <CampusFix user={user} apiRequest={apiRequest} />}
          {activeId === 'classscout' && <ClassScout user={user} apiRequest={apiRequest} />}
          {activeId === 'findit' && <FindIt user={user} apiRequest={apiRequest} />}
          {activeId === 'eventsphere' && <EventSphere user={user} apiRequest={apiRequest} />}
          {activeId === 'announcements' && <StudySync user={user} apiRequest={apiRequest} />}
        </main>
      </div>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [checking, setChecking] = useState(true);
  const [pathname, setPathname] = useState(() => window.location.pathname);

  useEffect(() => {
    const onPop = () => setPathname(window.location.pathname);
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  function navigate(path) {
    if (window.location.pathname !== path) {
      window.history.pushState({}, '', path);
      setPathname(path);
    }
  }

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
    const portal = pathname === '/admin' ? 'admin' : 'student';
    return <AuthScreen portal={portal} onSuccess={setUser} onNavigate={navigate} />;
  }

  if (user.role === 'admin') {
    return <AdminDashboard user={user} onLogout={handleLogout} />;
  }

  if (user.role === 'student' && !user.college_id) {
    return <CollegeSelectScreen user={user} onSelected={setUser} onLogout={handleLogout} />;
  }

  return <Dashboard user={user} onLogout={handleLogout} />;
}
