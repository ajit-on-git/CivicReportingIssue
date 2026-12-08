import 'dotenv/config';
import mongoose from 'mongoose';
import User from './models/User.js';
import Department from './models/Department.js';
import Complaint from './models/Complaint.js';
import Feedback from './models/Feedback.js';
import generateComplaintId from './utils/generateComplaintId.js';

/**
 * Standalone MongoDB Atlas seed script.
 * Reads ADMIN_EMAIL, ADMIN_PASSWORD, and WORKER_INITIAL_PASSWORD from environment variables.
 * Run via: npm run seed
 */
async function seedMongoDB() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('MONGODB_URI is required to run the MongoDB seed script.');
    process.exit(1);
  }

  const adminPassword = process.env.ADMIN_PASSWORD;
  const workerPassword = process.env.WORKER_INITIAL_PASSWORD;

  if (!adminPassword || adminPassword.length < 8) {
    console.error('Set ADMIN_PASSWORD (min 8 chars) in .env before running seed.');
    process.exit(1);
  }
  if (!workerPassword || workerPassword.length < 8) {
    console.error('Set WORKER_INITIAL_PASSWORD (min 8 chars) in .env before running seed.');
    process.exit(1);
  }

  await mongoose.connect(uri);
  console.log('Connected to MongoDB for seeding...');

  const deptDefinitions = [
    {
      name: 'Roads & Urban Infrastructure',
      description: 'Maintains municipal roadways, arterial pothole repairs, and pavement resurfacing.',
      categories: ['Road damage and potholes', 'Other civic issues'],
    },
    {
      name: 'Sanitation & Solid Waste Management',
      description: 'Oversees municipal bin collection, waste transfer stations, and public sanitation.',
      categories: ['Garbage and waste overflow', 'Public sanitation'],
    },
    {
      name: 'Water Supply & Storm Drainage',
      description: 'Manages potable water pipelines, leak repairs, and urban stormwater drainage.',
      categories: ['Water leakage', 'Drainage problems'],
    },
    {
      name: 'Street Lighting & Electrical Works',
      description: 'Maintains LED streetlamps, traffic intersection lighting, and feeder pillars.',
      categories: ['Broken streetlights'],
    },
  ];

  const departments = [];
  for (const def of deptDefinitions) {
    let dept = await Department.findOne({ name: def.name });
    if (!dept) {
      dept = await Department.create(def);
    }
    departments.push(dept);
  }

  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@civicconnect.gov.in').toLowerCase();
  let admin = await User.findOne({ email: adminEmail });
  if (!admin) {
    admin = await User.create({
      name: 'Municipal Commissioner',
      email: adminEmail,
      password: adminPassword,
      phone: '+91 20 2550 1000',
      role: 'admin',
    });
  }

  const workerSpecs = [
    {
      name: 'Rajesh Kulkarni',
      email: 'rajesh.roads@civicconnect.gov.in',
      phone: '+91 98221 44011',
      department: departments[0]._id,
    },
    {
      name: 'Sunita Patil',
      email: 'sunita.water@civicconnect.gov.in',
      phone: '+91 98221 44022',
      department: departments[2]._id,
    },
  ];

  const workers = [];
  for (const spec of workerSpecs) {
    let w = await User.findOne({ email: spec.email });
    if (!w) {
      w = await User.create({
        ...spec,
        password: workerPassword,
        role: 'worker',
      });
    }
    workers.push(w);
  }

  let sampleCitizen = await User.findOne({ email: 'citizen.sample@civicconnect.local' });
  if (!sampleCitizen) {
    sampleCitizen = await User.create({
      name: 'Aarav Deshmukh',
      email: 'citizen.sample@civicconnect.local',
      password: workerPassword,
      phone: '+91 98204 51120',
      role: 'citizen',
    });
  }

  const existingCount = await Complaint.countDocuments();
  if (existingCount === 0) {
    const resolvedComplaint = await Complaint.create({
      complaintId: generateComplaintId(),
      title: 'Non-functional LED streetlights on Aundh Bridge approach',
      description: 'Three consecutive LED poles along the western pedestrian lane have been out for four nights.',
      category: 'Broken streetlights',
      location: { type: 'Point', coordinates: [73.8077, 18.559] },
      address: 'Aundh-Baner Link Road, Pune',
      status: 'resolved',
      priority: 'high',
      reportedBy: sampleCitizen._id,
      department: departments[3]._id,
      assignedWorker: workers[0]._id,
      resolutionNotes: 'Replaced LED driver ballasts and restored feeder fuse connection.',
      resolvedAt: new Date(),
      timeline: [
        {
          previousStatus: null,
          newStatus: 'pending',
          updatedBy: sampleCitizen._id,
          updatedByName: sampleCitizen.name,
          updatedByRole: 'citizen',
          remarks: 'Submitted by citizen.',
        },
        {
          previousStatus: 'in_progress',
          newStatus: 'resolved',
          updatedBy: workers[0]._id,
          updatedByName: workers[0].name,
          updatedByRole: 'worker',
          remarks: 'Repairs completed and inspected.',
        },
      ],
    });

    await Feedback.create({
      complaint: resolvedComplaint._id,
      citizen: sampleCitizen._id,
      rating: 5,
      comment: 'Fast turnaround and clear photographic confirmation.',
    });

    await Complaint.create({
      complaintId: generateComplaintId(),
      title: 'Deep pothole near JM Road bus stop',
      description: 'Large asphalt depression causing traffic hazards for two-wheelers.',
      category: 'Road damage and potholes',
      location: { type: 'Point', coordinates: [73.8478, 18.5226] },
      address: 'Jangli Maharaj Road, Pune',
      status: 'pending',
      priority: 'high',
      reportedBy: sampleCitizen._id,
      department: departments[0]._id,
      timeline: [
        {
          previousStatus: null,
          newStatus: 'pending',
          updatedBy: sampleCitizen._id,
          updatedByName: sampleCitizen.name,
          updatedByRole: 'citizen',
          remarks: 'Submitted by citizen.',
        },
      ],
    });
  }

  console.log('CivicConnect MongoDB seed completed.');
  await mongoose.disconnect();
}

seedMongoDB().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
