import mongoose from 'mongoose';

export const ISSUE_CATEGORIES = [
  'Road damage and potholes',
  'Garbage and waste overflow',
  'Water leakage',
  'Drainage problems',
  'Broken streetlights',
  'Public sanitation',
  'Other civic issues',
];

const departmentSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Department name is required'],
      unique: true,
      trim: true,
      maxlength: [120, 'Department name cannot exceed 120 characters'],
    },
    description: {
      type: String,
      required: [true, 'Department description is required'],
      trim: true,
      maxlength: [500, 'Description cannot exceed 500 characters'],
    },
    categories: {
      type: [String],
      default: [],
      validate: {
        validator: (arr) => arr.every((c) => ISSUE_CATEGORIES.includes(c)),
        message: 'One or more invalid issue categories supplied',
      },
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

export const Department =
  mongoose.models.Department || mongoose.model('Department', departmentSchema);
export default Department;
