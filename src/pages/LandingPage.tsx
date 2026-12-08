import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { getHomePathForRole } from '../routes/ProtectedRoute';
import complaintService from '../services/complaintService';
import { ComplaintsMap } from '../components/maps/ComplaintsMap';
import { StatusText, formatShortDate } from '../components/common/StatusText';
import { SafeImage } from '../components/common/SafeImage';
import heroCityImage from '../assets/images/civic_hero_city_1796730174447.jpg';
import { ISSUE_CATEGORIES, type Complaint } from '../types';

const WORKFLOW_STEPS = [
  {
    step: '01. Citizen Report',
    detail: 'Capture a street-level photo, pin exact GPS coordinates on OpenStreetMap, and receive a tracking ID.',
  },
  {
    step: '02. Admin Verification',
    detail: 'Municipal officers review photographic evidence, verify authenticity, and assign urgency priority.',
  },
  {
    step: '03. Department Dispatch',
    detail: 'Verified reports are routed to the responsible engineering or sanitation department and field worker.',
  },
  {
    step: '04. Field Resolution',
    detail: 'Assigned crews start work on site, log repair notes, and upload photographic proof upon completion.',
  },
  {
    step: '05. Citizen Feedback',
    detail: 'Citizens inspect the resolution photograph, review the audit timeline, and rate municipal service quality.',
  },
];

export function LandingPage() {
  const { user } = useAuth();
  const [overview, setOverview] = useState<{
    counts: {
      total: number;
      pending: number;
      verified: number;
      assigned: number;
      in_progress: number;
      resolved: number;
      rejected: number;
    };
    averageResolutionHours: number;
    averageRating: number;
    departmentsCount: number;
    complaints: Complaint[];
  } | null>(null);
  const [mapCategory, setMapCategory] = useState<string>('all');
  const [mapStatus, setMapStatus] = useState<string>('all');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    complaintService
      .getPublicOverview()
      .then((data) => {
        if (active) setOverview(data);
      })
      .catch(() => {
        // Keep page functional even if public overview temporarily fails
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const filteredMapComplaints = (overview?.complaints || []).filter((c) => {
    if (mapCategory !== 'all' && c.category !== mapCategory) return false;
    if (mapStatus !== 'all' && c.status !== mapStatus) return false;
    return true;
  });

  const primaryHref = user ? getHomePathForRole(user.role) : '/citizen/report';
  const primaryLabel = user ? 'Open Dashboard' : 'Report an Issue';

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-slate-900 flex flex-col">
      {/* Strict 3-Zone Top Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-[1280px] mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <Link
            to="/"
            className="text-lg font-bold tracking-tight text-[#0F2544] whitespace-nowrap shrink-0"
          >
            CivicConnect
          </Link>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <a href="#workflow" className="hover:text-[#0F2544] transition-colors whitespace-nowrap shrink-0">
              Workflow
            </a>
            <a href="#live-map" className="hover:text-[#0F2544] transition-colors whitespace-nowrap shrink-0">
              Live Map
            </a>
            <a href="#categories" className="hover:text-[#0F2544] transition-colors whitespace-nowrap shrink-0">
              Categories
            </a>
            <Link
              to={user ? getHomePathForRole(user.role) : '/login'}
              className="hover:text-[#0F2544] transition-colors whitespace-nowrap shrink-0"
            >
              {user ? user.name : 'Sign In'}
            </Link>
          </nav>

          <div className="shrink-0">
            <Link
              to={primaryHref}
              className="inline-flex items-center px-4 py-2 text-sm font-medium text-white bg-[#0F2544] rounded-md hover:bg-[#173560] transition-colors whitespace-nowrap shrink-0"
            >
              {primaryLabel}
            </Link>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* Hero Split */}
        <section className="bg-white border-b border-slate-200">
          <div className="max-w-[1280px] mx-auto px-6 py-14 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-xs font-semibold text-[#15803D] tracking-wide">
                  Municipal Civic Operations Platform · SIH 25031
                </p>
                <h1 className="mt-3 text-3xl sm:text-4xl lg:text-[42px] font-bold tracking-tight text-slate-900 leading-[1.15]">
                  Report civic infrastructure issues directly to the teams who resolve them
                </h1>
                <p className="mt-5 text-base text-slate-600 leading-relaxed max-w-xl">
                  CivicConnect unites citizens, municipal administrators, and field engineering crews on a single geo-tagged ledger—from first photograph to verified on-site repair.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <Link
                    to={user ? getHomePathForRole(user.role) : '/register'}
                    className="inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#0F2544] rounded-md hover:bg-[#173560] transition-colors whitespace-nowrap"
                  >
                    <span>{user ? 'Go to My Portal' : 'Register as Citizen'}</span>
                    <ArrowRight className="h-4 w-4" />
                  </Link>
                  <Link
                    to="/login"
                    className="px-5 py-3 text-sm font-semibold text-[#0F2544] bg-white border border-slate-300 rounded-md hover:bg-slate-50 transition-colors whitespace-nowrap"
                  >
                    Admin &amp; Worker Sign In
                  </Link>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="h-72 sm:h-96 lg:h-full rounded-lg overflow-hidden border border-slate-200">
                  <SafeImage
                    src={heroCityImage}
                    alt="Clean modern Indian municipal avenue and civic corporation building"
                    className="w-full h-full object-cover"
                  />
                </div>
              </div>
            </div>

            {/* Full-width 4-Column Live Metrics Strip from Real Database */}
            <div className="mt-12 pt-8 border-t border-slate-200 grid grid-cols-2 lg:grid-cols-4 gap-6">
              <div>
                <p className="text-xs font-medium text-slate-500">Total Civic Reports</p>
                <p className="mt-1.5 text-2xl sm:text-3xl font-bold text-slate-900 font-mono tabular-nums">
                  {loading ? '—' : overview?.counts.total ?? 0}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Resolved Issues</p>
                <p className="mt-1.5 text-2xl sm:text-3xl font-bold text-[#15803D] font-mono tabular-nums">
                  {loading ? '—' : overview?.counts.resolved ?? 0}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Avg. Resolution Time</p>
                <p className="mt-1.5 text-2xl sm:text-3xl font-bold text-slate-900 font-mono tabular-nums">
                  {loading
                    ? '—'
                    : overview?.averageResolutionHours
                    ? `${overview.averageResolutionHours} hrs`
                    : 'Pending data'}
                </p>
              </div>
              <div>
                <p className="text-xs font-medium text-slate-500">Active Departments</p>
                <p className="mt-1.5 text-2xl sm:text-3xl font-bold text-slate-900 font-mono tabular-nums">
                  {loading ? '—' : overview?.departmentsCount ?? 0}
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* Workflow Lifecycle */}
        <section id="workflow" className="max-w-[1280px] mx-auto px-6 py-16">
          <div className="max-w-2xl">
            <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
              End-to-end accountability across every civic complaint
            </h2>
            <p className="mt-2.5 text-sm sm:text-base text-slate-600 leading-relaxed">
              Every status transition is role-authorized and logged in an immutable audit timeline visible to both citizens and municipal supervisors.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-5 gap-6">
            {WORKFLOW_STEPS.map((item) => (
              <div
                key={item.step}
                className="bg-white border border-slate-200 rounded-lg p-5 flex flex-col justify-between"
              >
                <div>
                  <h3 className="text-sm font-semibold text-[#0F2544]">{item.step}</h3>
                  <p className="mt-2.5 text-sm text-slate-600 leading-relaxed">{item.detail}</p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Live Public Civic Map */}
        <section id="live-map" className="bg-white border-y border-slate-200">
          <div className="max-w-[1280px] mx-auto px-6 py-16">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6">
              <div>
                <h2 className="text-2xl sm:text-3xl font-bold text-slate-900">
                  Live municipal issue map
                </h2>
                <p className="mt-1.5 text-sm text-slate-600">
                  Real geo-tagged civic issues plotted on OpenStreetMap. Click any marker to inspect status and location details.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <select
                  aria-label="Filter map by category"
                  value={mapCategory}
                  onChange={(e) => setMapCategory(e.target.value)}
                  className="text-sm bg-white border border-slate-300 rounded-md px-3 py-2 text-slate-700"
                >
                  <option value="all">All Categories</option>
                  {ISSUE_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Filter map by status"
                  value={mapStatus}
                  onChange={(e) => setMapStatus(e.target.value)}
                  className="text-sm bg-white border border-slate-300 rounded-md px-3 py-2 text-slate-700"
                >
                  <option value="all">All Statuses</option>
                  <option value="pending">Pending Review</option>
                  <option value="verified">Verified</option>
                  <option value="assigned">Assigned</option>
                  <option value="in_progress">In Progress</option>
                  <option value="resolved">Resolved</option>
                </select>
              </div>
            </div>

            <ComplaintsMap complaints={filteredMapComplaints} heightClass="h-[440px]" />

            {/* Recent Public Complaints Table */}
            {filteredMapComplaints.length > 0 && (
              <div className="mt-8 overflow-x-auto border border-slate-200 rounded-lg">
                <table className="min-w-full divide-y divide-slate-200 text-sm">
                  <thead className="bg-slate-50 text-left text-xs font-semibold text-slate-600">
                    <tr>
                      <th className="px-4 py-3">Complaint ID</th>
                      <th className="px-4 py-3">Issue</th>
                      <th className="px-4 py-3">Category</th>
                      <th className="px-4 py-3">Department</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Reported</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200 bg-white">
                    {filteredMapComplaints.slice(0, 6).map((c) => (
                      <tr key={c._id} className="hover:bg-slate-50">
                        <td className="px-4 py-3 font-mono text-xs font-medium text-slate-700 whitespace-nowrap">
                          {c.complaintId}
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900 max-w-xs truncate">
                          {c.title}
                        </td>
                        <td className="px-4 py-3 text-slate-600 whitespace-nowrap">{c.category}</td>
                        <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                          {c.department?.name || 'Unassigned'}
                        </td>
                        <td className="px-4 py-3 whitespace-nowrap">
                          <StatusText status={c.status} />
                        </td>
                        <td className="px-4 py-3 text-right text-xs font-mono tabular-nums text-slate-500 whitespace-nowrap">
                          {formatShortDate(c.createdAt)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        {/* Supported Civic Categories */}
        <section id="categories" className="max-w-[1280px] mx-auto px-6 py-16">
          <h2 className="text-2xl font-bold text-slate-900">Supported municipal issue categories</h2>
          <p className="mt-2 text-sm text-slate-600">
            Complaints are automatically matched with the relevant municipal department for rapid triage.
          </p>
          <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {ISSUE_CATEGORIES.map((category, idx) => (
              <div
                key={category}
                className="bg-white border border-slate-200 rounded-lg px-5 py-4 flex items-baseline justify-between gap-3"
              >
                <span className="text-sm font-medium text-slate-900">{category}</span>
                <span className="text-xs font-mono text-slate-400">0{idx + 1}</span>
              </div>
            ))}
          </div>
        </section>
      </main>

      <footer className="bg-white border-t border-slate-200">
        <div className="max-w-[1280px] mx-auto px-6 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500">
          <p>CivicConnect · Crowdsourced Civic Issue Reporting &amp; Resolution System (SIH 25031)</p>
          <div className="flex items-center gap-6">
            <Link to="/register" className="hover:text-slate-900">
              Citizen Registration
            </Link>
            <Link to="/login" className="hover:text-slate-900">
              Portal Sign In
            </Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default LandingPage;
