import { useEffect, useState } from 'react';
import { Users } from 'lucide-react';

export default function AdminStudents({ apiRequest }) {
  const [students, setStudents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/api/admin/students')
      .then((data) => setStudents(data.students))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, []);

  return (
    <section className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6 shadow-2xs space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <Users className="h-5 w-5 text-indigo-600" />
          <div>
            <h3 className="text-base font-semibold text-slate-900">College Students</h3>
            <p className="text-xs text-slate-500">
              Students from your college who have logged in
            </p>
          </div>
        </div>
        <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-medium text-slate-600">
          {students.length}
        </span>
      </div>

      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="text-sm text-slate-500 py-6 text-center">Loading students...</div>
      ) : students.length === 0 ? (
        <div className="text-sm text-slate-500 py-6 text-center">
          No students from your college have logged in yet.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs text-slate-500">
                <th className="py-2 pr-4">Name</th>
                <th className="py-2 pr-4">Email</th>
                <th className="py-2 pr-4">Student ID</th>
                <th className="py-2">Last Login</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {students.map((s) => (
                <tr key={s.id}>
                  <td className="py-2.5 pr-4 font-medium text-slate-900">{s.name}</td>
                  <td className="py-2.5 pr-4 text-slate-600">{s.email}</td>
                  <td className="py-2.5 pr-4 text-slate-500">{s.student_id || '—'}</td>
                  <td className="py-2.5 text-slate-500">
                    {s.last_login ? new Date(s.last_login + 'Z').toLocaleString() : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
