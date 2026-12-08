import mongoose from 'mongoose';
import { ISSUE_CATEGORIES } from './Department.js';

export const COMPLAINT_STATUSES = [
  'pending',
  'verified',
  'assigned',
  'in_progress',
  'resolved',
  'rejected',
];

export const COMPLAINT_PRIORITIES = ['low', 'medium', 'high', 'critical'];

const timelineEntrySchema = new mongoose.Schema(
  {
    previousStatus: {
      type: String,
      enum: [...COMPLAINT_STATUSES, null],
      default: null,
    },
    newStatus: {
      type: String,
      enum: COMPLAINT_STATUSES,
      required: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    updatedByName: {
      type: String,
      default: 'System',
    },
    updatedByRole: {
      type: String,
      default: 'system',
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
    remarks: {
      type: String,
      trim: true,
      default: '',
      maxlength: 500,
    },
  },
  { _id: false }
);

const complaintSchema = new mongoose.Schema(
  {
    complaintId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Issue title is required'],
      trim: true,
      minlength: [5, 'Title must be at least 5 characters'],
      maxlength: [160, 'Title cannot exceed 160 characters'],
    },
    description: {
      type: String,
      required: [true, 'Issue description is required'],
      trim: true,
      minlength: [10, 'Description must be at least 10 characters'],
      maxlength: [2000, 'Description cannot exceed 2000 characters'],
    },
    category: {
      type: String,
      required: [true, 'Issue category is required'],
      enum: ISSUE_CATEGORIES,
      index: true,
    },
    image: {
      type: String,
      default: '',
    },
    location: {
      type: {
        type: String,
        enum: ['Point'],
        required: true,
        default: 'Point',
      },
      // GeoJSON order: [longitude, latitude]
      coordinates: {
        type: [Number],
        required: [true, 'Location coordinates [longitude, latitude] are required'],
        validate: {
          validator: (coords) =>
            Array.isArray(coords) &&
            coords.length === 2 &&
            coords[0] >= -180 &&
            coords[0] <= 180 &&
            coords[1] >= -90 &&
            coords[1] <= 90,
          message: 'Coordinates must be [longitude, latitude] within valid bounds',
        },
      },
    },
    address: {
      type: String,
      trim: true,
      default: '',
      maxlength: 300,
    },
    status: {
      type: String,
      enum: COMPLAINT_STATUSES,
      default: 'pending',
      index: true,
    },
    priority: {
      type: String,
      enum: COMPLAINT_PRIORITIES,
      default: 'medium',
      index: true,
    },
    rejectionReason: {
      type: String,
      trim: true,
      default: '',
      maxlength: 500,
    },
    reportedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    department: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Department',
      default: null,
      index: true,
    },
    assignedWorker: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true,
    },
    resolutionImage: {
      type: String,
      default: '',
    },
    resolutionNotes: {
      type: String,
      trim: true,
      default: '',
      maxlength: 1500,
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
    upvoters: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: 'User',
        },
      ],
      default: [],
    },
    upvoteCount: {
      type: Number,
      default: 0,
      index: true,
    },
    slaDueAt: {
      type: Date,
      default: null,
      index: true,
    },
    escalated: {
      type: Boolean,
      default: false,
      index: true,
    },
    escalatedAt: {
      type: Date,
      default: null,
    },
    timeline: {
      type: [timelineEntrySchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

complaintSchema.index({ location: '2dsphere' });
complaintSchema.index({ status: 1, category: 1, createdAt: -1 });
complaintSchema.index({ upvoteCount: -1, createdAt: -1 });

export const Complaint =
  mongoose.models.Complaint || mongoose.model('Complaint', complaintSchema);
export default Complaint;
