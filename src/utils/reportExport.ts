import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { AnalyticsSummary, Complaint } from '../types';

function formatStamp(iso?: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function drawHeader(doc: jsPDF, title: string, subtitle: string) {
  doc.setFillColor(15, 37, 68);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 30, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(15);
  doc.text('CivicConnect', 14, 13);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.text(title, 14, 21);

  const pageWidth = doc.internal.pageSize.getWidth();
  doc.setFontSize(8.5);
  doc.text(`Generated: ${formatStamp(new Date().toISOString())}`, pageWidth - 14, 13, {
    align: 'right',
  });
  doc.text(subtitle, pageWidth - 14, 21, { align: 'right' });
  doc.setTextColor(15, 23, 42);
}

/**
 * Generates and downloads an official Citizen Complaint Receipt PDF.
 */
export function downloadComplaintReceiptPdf(complaint: Complaint) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  drawHeader(doc, 'Official Citizen Complaint Receipt', `Tracking ID: ${complaint.complaintId}`);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(13);
  doc.text(complaint.title, 14, 42, { maxWidth: 182 });

  const [lng, lat] = complaint.location?.coordinates || [0, 0];
  const slaLabel = complaint.isOverdue
    ? `Overdue (Target ${complaint.slaHours || 72}h · Due ${formatStamp(complaint.slaDueAt)})`
    : complaint.status === 'resolved'
    ? complaint.slaBreached
      ? 'Resolved after SLA target'
      : 'Resolved within SLA target'
    : `Target ${complaint.slaHours || 72}h · Due ${formatStamp(complaint.slaDueAt)}`;

  autoTable(doc, {
    startY: 50,
    theme: 'grid',
    headStyles: { fillColor: [15, 37, 68], fontSize: 9 },
    styles: { fontSize: 9, cellPadding: 3 },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 48 } },
    head: [['Field', 'Recorded Details']],
    body: [
      ['Complaint Tracking ID', complaint.complaintId],
      ['Current Status', complaint.status.replace('_', ' ').toUpperCase()],
      ['Priority Level', (complaint.priority || 'medium').toUpperCase()],
      ['Category', complaint.category],
      ['SLA Resolution Target', slaLabel],
      ['Citizen Upvotes ("Me Too")', String(complaint.upvoteCount ?? 0)],
      ['Reported On', formatStamp(complaint.createdAt)],
      ['Reported By', complaint.reportedBy?.name || 'Registered Citizen'],
      ['Assigned Department', complaint.department?.name || 'Pending Verification'],
      ['Assigned Field Worker', complaint.assignedWorker?.name || 'Not Yet Dispatched'],
      ['Address / Landmark', complaint.address || 'Pinned via GPS coordinates'],
      ['GPS Coordinates', `Lat ${lat.toFixed(5)}, Lng ${lng.toFixed(5)}`],
    ],
  });

  const afterTableY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 140;
  let y = afterTableY + 8;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Issue Description', 14, y);
  y += 5;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  const descLines = doc.splitTextToSize(complaint.description || '—', 182);
  doc.text(descLines, 14, y);
  y += descLines.length * 4.5 + 5;

  if (complaint.resolutionNotes) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.text('Field Resolution Notes', 14, y);
    y += 5;
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    const resLines = doc.splitTextToSize(complaint.resolutionNotes, 182);
    doc.text(resLines, 14, y);
    y += resLines.length * 4.5 + 5;
  }

  if (complaint.timeline && complaint.timeline.length > 0) {
    if (y > 240) {
      doc.addPage();
      y = 18;
    }
    autoTable(doc, {
      startY: y + 2,
      theme: 'striped',
      headStyles: { fillColor: [30, 58, 95], fontSize: 8.5 },
      styles: { fontSize: 8, cellPadding: 2.5 },
      head: [['Timestamp', 'Status', 'Updated By', 'Remarks']],
      body: complaint.timeline.map((t) => [
        formatStamp(t.timestamp),
        t.newStatus.replace('_', ' ').toUpperCase(),
        `${t.updatedByName} (${t.updatedByRole})`,
        t.remarks || '—',
      ]),
    });
  }

  doc.save(`CivicConnect-Receipt-${complaint.complaintId}.pdf`);
}

/**
 * Generates and downloads a Municipal Admin Complaint Queue PDF Report.
 */
export function downloadAdminComplaintsPdf(complaints: Complaint[], filterSummary: string) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  drawHeader(doc, 'Municipal Complaint Operations Report', filterSummary || 'Filtered Queue');

  autoTable(doc, {
    startY: 36,
    theme: 'grid',
    headStyles: { fillColor: [15, 37, 68], fontSize: 8.5 },
    styles: { fontSize: 8, cellPadding: 2.5 },
    head: [
      ['ID', 'Issue Title', 'Category', 'Priority', 'Status', 'Upvotes', 'SLA Status', 'Department', 'Worker', 'Reported'],
    ],
    body: complaints.map((c) => [
      c.complaintId,
      c.title.slice(0, 48),
      c.category,
      (c.priority || 'medium').toUpperCase(),
      c.status.replace('_', ' ').toUpperCase(),
      String(c.upvoteCount ?? 0),
      c.isOverdue
        ? 'OVERDUE'
        : c.status === 'resolved'
        ? 'CLOSED'
        : c.slaDueAt
        ? formatStamp(c.slaDueAt)
        : '—',
      c.department?.name || 'Unassigned',
      c.assignedWorker?.name || '—',
      formatStamp(c.createdAt),
    ]),
  });

  doc.save(`CivicConnect-Complaints-Report-${new Date().toISOString().slice(0, 10)}.pdf`);
}

/**
 * Generates and downloads an Executive Municipal Analytics & SLA Accountability PDF Report.
 */
export function downloadAdminAnalyticsPdf(analytics: AnalyticsSummary) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  drawHeader(doc, 'Municipal Analytics & SLA Accountability Report', 'CivicConnect SIH 25031');

  const resolutionRate =
    analytics.counts.total > 0
      ? Math.round((analytics.counts.resolved / analytics.counts.total) * 100)
      : 0;
  const slaRate = analytics.slaMetrics?.slaComplianceRate ?? 100;
  const overdueCount = analytics.slaMetrics?.overdueCount ?? 0;

  autoTable(doc, {
    startY: 38,
    theme: 'grid',
    headStyles: { fillColor: [15, 37, 68], fontSize: 9 },
    styles: { fontSize: 9, cellPadding: 3 },
    head: [['Executive Metric', 'Value', 'Executive Metric', 'Value']],
    body: [
      ['Total Complaints', String(analytics.counts.total), 'Resolution Rate', `${resolutionRate}%`],
      ['SLA Compliance Rate', `${slaRate}%`, 'Currently Overdue (SLA Breach)', String(overdueCount)],
      [
        'Avg. Resolution Time',
        `${analytics.averageResolutionHours} hrs`,
        'Avg. Citizen Rating',
        analytics.feedbackCount ? `${analytics.averageRating} / 5 (${analytics.feedbackCount})` : 'No ratings',
      ],
      [
        'Total Citizen Upvotes',
        String(analytics.slaMetrics?.totalUpvotes ?? 0),
        'Active Field Workers',
        String(analytics.workersCount),
      ],
    ],
  });

  const y1 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 95;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('Department Performance & SLA Ledger', 14, y1 + 10);

  autoTable(doc, {
    startY: y1 + 14,
    theme: 'striped',
    headStyles: { fillColor: [15, 37, 68], fontSize: 8.5 },
    styles: { fontSize: 8.5, cellPadding: 2.5 },
    head: [['Department', 'Total', 'Pending/Verified', 'Active', 'Overdue', 'Resolved', 'Completion %']],
    body: analytics.departmentStats.map((d) => [
      d.name,
      String(d.total),
      String(d.pending),
      String(d.inProgress),
      String(d.overdue ?? 0),
      String(d.resolved),
      `${d.total > 0 ? Math.round((d.resolved / d.total) * 100) : 0}%`,
    ]),
  });

  let y2 = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 165;
  if (analytics.categoryStats.length > 0) {
    if (y2 > 240) {
      doc.addPage();
      y2 = 10;
    }
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('Complaints by Civic Category', 14, y2 + 10);

    autoTable(doc, {
      startY: y2 + 14,
      theme: 'striped',
      headStyles: { fillColor: [30, 58, 95], fontSize: 8.5 },
      styles: { fontSize: 8.5, cellPadding: 2.5 },
      head: [['Civic Category', 'Complaints Count']],
      body: analytics.categoryStats.map((c) => [c.category, String(c.count)]),
    });
  }

  doc.save(`CivicConnect-Analytics-Report-${new Date().toISOString().slice(0, 10)}.pdf`);
}

export function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
