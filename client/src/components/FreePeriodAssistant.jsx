import { useEffect, useState } from 'react';
import { BookOpen, Building2, CalendarDays, Clock, Sparkles } from 'lucide-react';

export default function FreePeriodAssistant({ apiRequest }) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    apiRequest('/api/assistant/free-periods')
      .then(setData)
      .catch(() => setData(null))
      .finally(() => setLoading(false));
  }, []);

  if (loading || !data) return null;

  return (
    <section className="bg-gradient-to-r from-indigo-50 to-sky-50 rounded-2xl border border-indigo-200 p-5 shadow-2xs space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-indigo-600" />
          <div>
            <h3 className="text-sm font-bold text-slate-900">Free Period Assistant</h3>
            <p className="text-xs text-slate-600">
              {data.day} ({data.date}) • {data.classes_count} scheduled{' '}
              {data.classes_count === 1 ? 'class' : 'classes'} today
            </p>
          </div>
        </div>
      </div>

      {data.gaps.length === 0 ? (
        <div className="rounded-xl bg-white/80 border border-indigo-100 px-4 py-3 text-xs text-slate-600">
          No free gaps detected between classes today. Add classes to StudySync to see gap suggestions.
        </div>
      ) : (
        <div className="space-y-3">
          {data.gaps.map((gap, idx) => (
            <div
              key={idx}
              className="rounded-xl bg-white border border-indigo-100 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-slate-900">
                  <Clock className="h-4 w-4 text-indigo-600" />
                  <span>
                    {gap.start_time} – {gap.end_time} ({gap.duration_minutes} min free)
                  </span>
                </div>
                <span className="text-xs text-slate-500">
                  Between {gap.after_subject} & {gap.before_subject}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="rounded-lg bg-slate-50 p-2.5 space-y-1">
                  <div className="font-semibold text-slate-700 flex items-center gap-1">
                    <Building2 className="h-3.5 w-3.5 text-sky-600" />
                    Available Rooms ({gap.available_rooms.length})
                  </div>
                  {gap.available_rooms.length === 0 ? (
                    <div className="text-slate-400">None available</div>
                  ) : (
                    gap.available_rooms.slice(0, 3).map((r) => (
                      <div key={r.id} className="text-slate-600 truncate">
                        • {r.name}
                      </div>
                    ))
                  )}
                </div>

                <div className="rounded-lg bg-slate-50 p-2.5 space-y-1">
                  <div className="font-semibold text-slate-700 flex items-center gap-1">
                    <BookOpen className="h-3.5 w-3.5 text-rose-600" />
                    Pending Assignments ({gap.pending_assignments.length})
                  </div>
                  {gap.pending_assignments.length === 0 ? (
                    <div className="text-slate-400">All caught up</div>
                  ) : (
                    gap.pending_assignments.slice(0, 3).map((a) => (
                      <div key={a.id} className="text-slate-600 truncate">
                        • {a.title} {a.due_date ? `(${a.due_date})` : ''}
                      </div>
                    ))
                  )}
                </div>

                <div className="rounded-lg bg-slate-50 p-2.5 space-y-1">
                  <div className="font-semibold text-slate-700 flex items-center gap-1">
                    <CalendarDays className="h-3.5 w-3.5 text-violet-600" />
                    Events in Gap ({gap.events.length})
                  </div>
                  {gap.events.length === 0 ? (
                    <div className="text-slate-400">No events during this gap</div>
                  ) : (
                    gap.events.map((ev) => (
                      <div key={ev.id} className="text-slate-600 truncate">
                        • {ev.title} ({ev.start_time}–{ev.end_time})
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
