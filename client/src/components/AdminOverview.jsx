import { useEffect, useState } from 'react';
import { CalendarDays, ClipboardList, Users, Wrench } from 'lucide-react';

export default function AdminOverview({ user, apiRequest, onNavigate }) {
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/api/admin/overview')
      .then(setStats)
      .catch((err) => setError(err.message));
  }, []);

  if (error) {
    return (
      <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
        {error}
      </div>
    );
  }

  const cards = [
    {
      label: 'Students Logged In',
      value: stats?.studentsLoggedIn ?? '—',
      icon: Users,
      accent: 'bg-teal-50 text-teal-700 border-teal-200',
      target: 'students',
    },
    {
      label: 'Open Complaints',
      value: stats?.openComplaints ?? '—',
      icon: Wrench,
      accent: 'bg-amber-50 text-amber-700 border-amber-200',
      target: 'campusfix',
    },
    {
      label: 'Pending Room Requests',
      value: stats?.pendingRoomRequests ?? '—',
      icon: ClipboardList,
      accent: 'bg-sky-50 text-sky-700 border-sky-200',
      target: 'classscout',
    },
    {
      label: 'College Events',
      value: stats?.eventsCount ?? '—',
      icon: CalendarDays,
      accent: 'bg-violet-50 text-violet-700 border-violet-200',
      target: 'eventsphere',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-2xs">
        <div className="text-xs font-semibold uppercase tracking-wider text-teal-700">
          {user.college_name}
        </div>
        <h3 className="text-xl font-bold text-slate-900 mt-1">Administration Overview</h3>
        <p className="text-sm text-slate-500 mt-0.5">
          Manage your college&apos;s students, maintenance complaints, room bookings, lost &amp; found, events, and announcements.
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.label}
              type="button"
              onClick={() => onNavigate(card.target)}
              className="bg-white rounded-2xl border border-slate-200 p-5 text-left hover:border-teal-300 hover:shadow-sm transition space-y-3"
            >
              <div className={`inline-flex p-2.5 rounded-xl border ${card.accent}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div>
                <div className="text-2xl font-bold text-slate-900">{card.value}</div>
                <div className="text-xs font-medium text-slate-500 mt-0.5">{card.label}</div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
