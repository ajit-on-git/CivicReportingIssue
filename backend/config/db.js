import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import Department from '../models/Department.js';
import Complaint from '../models/Complaint.js';
import Feedback from '../models/Feedback.js';
import Notification from '../models/Notification.js';
import { localStore, generateObjectId } from './localStore.js';

let dbMode = 'local'; // 'mongodb' | 'local'
let initialized = false;

export function getDbMode() {
  return dbMode;
}

export function isMongoConnected() {
  return dbMode === 'mongodb' && mongoose.connection.readyState === 1;
}

async function ensureDefaultDepartmentsInMongo() {
  const count = await Department.countDocuments();
  if (count > 0) return;

  await Department.insertMany([
    {
      name: 'Roads & Urban Infrastructure',
      description: 'Maintains municipal roadways, arterial pothole repairs, pavement resurfacing, and footpath accessibility.',
      categories: ['Road damage and potholes', 'Other civic issues'],
    },
    {
      name: 'Sanitation & Solid Waste Management',
      description: 'Oversees municipal bin collection, waste transfer stations, street sweeping, and public sanitation blocks.',
      categories: ['Garbage and waste overflow', 'Public sanitation'],
    },
    {
      name: 'Water Supply & Storm Drainage',
      description: 'Manages potable water pipelines, leak repairs, valve replacements, and urban stormwater drainage clearing.',
      categories: ['Water leakage', 'Drainage problems'],
    },
    {
      name: 'Street Lighting & Electrical Works',
      description: 'Maintains LED streetlamps, traffic intersection lighting, feeder pillars, and dark-spot elimination.',
      categories: ['Broken streetlights'],
    },
  ]);
}

async function syncEnvAdminAccount() {
  const envPassword = process.env.ADMIN_PASSWORD?.trim();
  if (!envPassword) return;

  const adminEmail = (process.env.ADMIN_EMAIL || 'admin@civicconnect.gov.in').trim().toLowerCase();

  if (isMongoConnected()) {
    let admin = await User.findOne({ email: adminEmail }).select('+password');
    if (!admin) {
      admin = new User({
        name: 'Municipal Commissioner',
        email: adminEmail,
        password: envPassword,
        phone: '+91 20 2550 1000',
        role: 'admin',
        isActive: true,
      });
      await admin.save();
    } else {
      admin.password = envPassword;
      admin.role = 'admin';
      await admin.save();
    }
    return;
  }

  const users = localStore.getCollection('users');
  const salt = await bcrypt.genSalt(10);
  const hashedPassword = await bcrypt.hash(envPassword, salt);
  const existing = users.find((u) => u.email.toLowerCase() === adminEmail);

  if (existing) {
    existing.password = hashedPassword;
    existing.role = 'admin';
    existing.updatedAt = new Date().toISOString();
  } else {
    const now = new Date().toISOString();
    users.push({
      _id: generateObjectId(),
      name: 'Municipal Commissioner',
      email: adminEmail,
      password: hashedPassword,
      phone: '+91 20 2550 1000',
      address: 'Municipal Corporation Headquarters',
      role: 'admin',
      department: null,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    });
  }
  localStore.save();
}

export async function connectDatabase() {
  if (initialized) return dbMode;

  const mongoUri = process.env.MONGODB_URI?.trim();
  if (mongoUri) {
    try {
      await mongoose.connect(mongoUri, {
        serverSelectionTimeoutMS: 6000,
      });
      dbMode = 'mongodb';
      console.log('[CivicConnect] Connected to MongoDB Atlas via Mongoose');
      await ensureDefaultDepartmentsInMongo();
      await Promise.allSettled([
        Complaint.createIndexes(),
        Feedback.createIndexes(),
        Notification.createIndexes(),
      ]);
    } catch (err) {
      console.warn(
        `[CivicConnect] MongoDB connection unavailable (${err.message}); falling back to persistent local store.`
      );
      dbMode = 'local';
      localStore.init();
    }
  } else {
    dbMode = 'local';
    localStore.init();
    console.log('[CivicConnect] Initialized persistent local database (.data/civicconnect.json)');
  }

  await syncEnvAdminAccount();
  initialized = true;
  return dbMode;
}

export default connectDatabase;
