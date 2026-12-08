import fs from 'fs';
import path from 'path';
import crypto from 'crypto';

const DATA_DIR = path.resolve(process.cwd(), '.data');
const DATA_FILE = path.resolve(DATA_DIR, 'civicconnect.json');

export function generateObjectId() {
  return crypto.randomBytes(12).toString('hex');
}

function createInitialSeed() {
  const now = Date.now();
  const hoursAgo = (h) => new Date(now - h * 3600 * 1000).toISOString();

  const deptRoadsId = generateObjectId();
  const deptSanitationId = generateObjectId();
  const deptWaterId = generateObjectId();
  const deptElectricalId = generateObjectId();

  const sampleCitizenId = generateObjectId();

  const departments = [
    {
      _id: deptRoadsId,
      name: 'Roads & Urban Infrastructure',
      description: 'Maintains municipal roadways, arterial pothole repairs, pavement resurfacing, and footpath accessibility.',
      categories: ['Road damage and potholes', 'Other civic issues'],
      createdAt: hoursAgo(240),
      updatedAt: hoursAgo(240),
    },
    {
      _id: deptSanitationId,
      name: 'Sanitation & Solid Waste Management',
      description: 'Oversees municipal bin collection, waste transfer stations, street sweeping, and public sanitation blocks.',
      categories: ['Garbage and waste overflow', 'Public sanitation'],
      createdAt: hoursAgo(240),
      updatedAt: hoursAgo(240),
    },
    {
      _id: deptWaterId,
      name: 'Water Supply & Storm Drainage',
      description: 'Manages potable water pipelines, leak repairs, valve replacements, and urban stormwater drainage clearing.',
      categories: ['Water leakage', 'Drainage problems'],
      createdAt: hoursAgo(240),
      updatedAt: hoursAgo(240),
    },
    {
      _id: deptElectricalId,
      name: 'Street Lighting & Electrical Works',
      description: 'Maintains LED streetlamps, traffic intersection lighting, feeder pillars, and dark-spot elimination.',
      categories: ['Broken streetlights'],
      createdAt: hoursAgo(240),
      updatedAt: hoursAgo(240),
    },
  ];

  // Note: Seeded citizen record is for displaying realistic civic reports on the public map/dashboard.
  // Its login hash is disabled so no default password exists in source code; users register freely
  // or initialize the admin account via the first-run setup flow.
  const users = [
    {
      _id: sampleCitizenId,
      name: 'Aarav Deshmukh',
      email: 'aarav.citizen@example.invalid',
      password: '!disabled-seed-account',
      phone: '+91 98204 51120',
      address: 'Sector 14, Shivaji Nagar, Pune',
      role: 'citizen',
      department: null,
      isActive: true,
      createdAt: hoursAgo(120),
      updatedAt: hoursAgo(120),
    },
  ];

  const complaints = [
    {
      _id: generateObjectId(),
      complaintId: 'CC-2026-410823',
      title: 'Deep crater pothole near JM Road Bus Stop',
      description:
        'A wide asphalt pothole roughly 1.2 meters across has formed on the left carriageway near the municipal bus bay, causing two-wheelers to swerve abruptly during peak commute hours.',
      category: 'Road damage and potholes',
      image: '/src/assets/images/issue_road_pothole_1796730174944.jpg',
      location: {
        type: 'Point',
        coordinates: [73.8478, 18.5226],
      },
      address: 'Jangli Maharaj Road, Near Deccan Gymkhana, Pune',
      status: 'pending',
      priority: 'high',
      rejectionReason: '',
      reportedBy: sampleCitizenId,
      department: deptRoadsId,
      assignedWorker: null,
      resolutionImage: '',
      resolutionNotes: '',
      resolvedAt: null,
      timeline: [
        {
          previousStatus: null,
          newStatus: 'pending',
          updatedBy: sampleCitizenId,
          updatedByName: 'Aarav Deshmukh',
          updatedByRole: 'citizen',
          timestamp: hoursAgo(18),
          remarks: 'Complaint submitted with geo-tagged field photograph.',
        },
      ],
      createdAt: hoursAgo(18),
      updatedAt: hoursAgo(18),
    },
    {
      _id: generateObjectId(),
      complaintId: 'CC-2026-410791',
      title: 'Overflowing community waste bin at FC Road Market',
      description:
        'The steel municipal dumpster at the market corner has not been cleared for two days. Waste bags are spilling onto the pedestrian curb and blocking rainwater grating.',
      category: 'Garbage and waste overflow',
      image: '/src/assets/images/issue_garbage_overflow_1796730174992.jpg',
      location: {
        type: 'Point',
        coordinates: [73.8415, 18.5284],
      },
      address: 'Fergusson College Road, Ward 14 Commercial Lane, Pune',
      status: 'verified',
      priority: 'medium',
      rejectionReason: '',
      reportedBy: sampleCitizenId,
      department: deptSanitationId,
      assignedWorker: null,
      resolutionImage: '',
      resolutionNotes: '',
      resolvedAt: null,
      timeline: [
        {
          previousStatus: null,
          newStatus: 'pending',
          updatedBy: sampleCitizenId,
          updatedByName: 'Aarav Deshmukh',
          updatedByRole: 'citizen',
          timestamp: hoursAgo(30),
          remarks: 'Complaint registered by citizen.',
        },
        {
          previousStatus: 'pending',
          newStatus: 'verified',
          updatedBy: null,
          updatedByName: 'Municipal Desk',
          updatedByRole: 'admin',
          timestamp: hoursAgo(24),
          remarks: 'Verified via ward sanitation inspection. Ready for crew dispatch.',
        },
      ],
      createdAt: hoursAgo(30),
      updatedAt: hoursAgo(24),
    },
    {
      _id: generateObjectId(),
      complaintId: 'CC-2026-410655',
      title: 'Pressurized water main leakage flooding Shivaji Nagar sidewalk',
      description:
        'Clean potable water is continuously gushing out of a cracked underground valve chamber near the public library corner, wasting water and making the footpath slippery.',
      category: 'Water leakage',
      image: '/src/assets/images/issue_water_leakage_1796730175334.jpg',
      location: {
        type: 'Point',
        coordinates: [73.8567, 18.5308],
      },
      address: 'Shivaji Nagar Main Avenue, Opposite Municipal Library, Pune',
      status: 'in_progress',
      priority: 'critical',
      rejectionReason: '',
      reportedBy: sampleCitizenId,
      department: deptWaterId,
      assignedWorker: null,
      resolutionImage: '',
      resolutionNotes: '',
      resolvedAt: null,
      timeline: [
        {
          previousStatus: null,
          newStatus: 'pending',
          updatedBy: sampleCitizenId,
          updatedByName: 'Aarav Deshmukh',
          updatedByRole: 'citizen',
          timestamp: hoursAgo(42),
          remarks: 'Reported active water pipeline rupture.',
        },
        {
          previousStatus: 'pending',
          newStatus: 'verified',
          updatedBy: null,
          updatedByName: 'Municipal Desk',
          updatedByRole: 'admin',
          timestamp: hoursAgo(38),
          remarks: 'Escalated to critical priority due to potable water loss.',
        },
        {
          previousStatus: 'verified',
          newStatus: 'assigned',
          updatedBy: null,
          updatedByName: 'Municipal Desk',
          updatedByRole: 'admin',
          timestamp: hoursAgo(35),
          remarks: 'Assigned to Water Supply & Storm Drainage emergency unit.',
        },
        {
          previousStatus: 'assigned',
          newStatus: 'in_progress',
          updatedBy: null,
          updatedByName: 'Emergency Repair Crew',
          updatedByRole: 'worker',
          timestamp: hoursAgo(12),
          remarks: 'Valve isolated and gasket replacement underway on site.',
        },
      ],
      createdAt: hoursAgo(42),
      updatedAt: hoursAgo(12),
    },
    {
      _id: generateObjectId(),
      complaintId: 'CC-2026-410412',
      title: 'Three non-functional LED streetlights on Aundh Bridge approach',
      description:
        'Pole numbers 14 through 16 along the western pedestrian lane have been completely dark since last Tuesday, reducing visibility for evening walkers and cyclists.',
      category: 'Broken streetlights',
      image: '/src/assets/images/issue_streetlight_repaired_1796730176201.jpg',
      location: {
        type: 'Point',
        coordinates: [73.8077, 18.559],
      },
      address: 'Aundh-Baner Link Road, Lamp Poles 14-16, Pune',
      status: 'resolved',
      priority: 'high',
      rejectionReason: '',
      reportedBy: sampleCitizenId,
      department: deptElectricalId,
      assignedWorker: null,
      resolutionImage: '/src/assets/images/issue_streetlight_repaired_1796730176201.jpg',
      resolutionNotes:
        'Replaced faulty driver assemblies and corroded feeder junction fuses on poles 14, 15, and 16. Verified full lux output at dusk.',
      resolvedAt: hoursAgo(8),
      timeline: [
        {
          previousStatus: null,
          newStatus: 'pending',
          updatedBy: sampleCitizenId,
          updatedByName: 'Aarav Deshmukh',
          updatedByRole: 'citizen',
          timestamp: hoursAgo(56),
          remarks: 'Reported dark corridor along pedestrian bridge approach.',
        },
        {
          previousStatus: 'pending',
          newStatus: 'verified',
          updatedBy: null,
          updatedByName: 'Municipal Desk',
          updatedByRole: 'admin',
          timestamp: hoursAgo(50),
          remarks: 'Verified and routed to Street Lighting & Electrical Works.',
        },
        {
          previousStatus: 'verified',
          newStatus: 'assigned',
          updatedBy: null,
          updatedByName: 'Municipal Desk',
          updatedByRole: 'admin',
          timestamp: hoursAgo(44),
          remarks: 'Dispatched bucket-truck maintenance team.',
        },
        {
          previousStatus: 'assigned',
          newStatus: 'in_progress',
          updatedBy: null,
          updatedByName: 'Electrical Field Unit',
          updatedByRole: 'worker',
          timestamp: hoursAgo(20),
          remarks: 'Testing feeder circuit and replacing LED ballast drivers.',
        },
        {
          previousStatus: 'in_progress',
          newStatus: 'resolved',
          updatedBy: null,
          updatedByName: 'Electrical Field Unit',
          updatedByRole: 'worker',
          timestamp: hoursAgo(8),
          remarks: 'All three LED fixtures restored and verified illuminated.',
        },
      ],
      createdAt: hoursAgo(56),
      updatedAt: hoursAgo(8),
    },
  ];

  const feedbacks = [
    {
      _id: generateObjectId(),
      complaint: complaints[3]._id,
      citizen: sampleCitizenId,
      rating: 5,
      comment: 'Prompt repair within 48 hours. The entire bridge stretch is brightly lit and safe for evening commuters again.',
      createdAt: hoursAgo(4),
      updatedAt: hoursAgo(4),
    },
  ];

  return { users, departments, complaints, feedbacks, notifications: [] };
}

class LocalStore {
  constructor() {
    this.data = null;
  }

  init() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (fs.existsSync(DATA_FILE)) {
      try {
        const raw = fs.readFileSync(DATA_FILE, 'utf8');
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.users) && Array.isArray(parsed.complaints)) {
          if (!Array.isArray(parsed.notifications)) parsed.notifications = [];
          this.data = parsed;
          return;
        }
      } catch {
        // Re-initialize if file is corrupted
      }
    }
    this.data = createInitialSeed();
    this.save();
  }

  save() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = `${DATA_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(this.data, null, 2), 'utf8');
    fs.renameSync(tmpFile, DATA_FILE);
  }

  getCollection(name) {
    if (!this.data) this.init();
    if (!Array.isArray(this.data[name])) {
      this.data[name] = [];
    }
    return this.data[name];
  }
}

export const localStore = new LocalStore();
export default localStore;
