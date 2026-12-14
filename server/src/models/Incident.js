import mongoose from 'mongoose';

export const INCIDENT_SEVERITIES = ['P1', 'P2', 'P3', 'P4'];
export const INCIDENT_STATUSES = ['Investigating', 'Identified', 'Monitoring', 'Resolved'];

const timelineEntrySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: INCIDENT_STATUSES,
      required: true,
    },
    message: {
      type: String,
      required: [true, 'Timeline update message is required'],
      trim: true,
      minlength: [2, 'Timeline message must be at least 2 characters'],
      maxlength: [1000, 'Timeline message must be at most 1000 characters'],
    },
    author: {
      type: String,
      trim: true,
      maxlength: [60, 'Author name must be at most 60 characters'],
      default: 'On-Call Engineer',
    },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

const actionItemSchema = new mongoose.Schema(
  {
    text: {
      type: String,
      required: [true, 'Action item text is required'],
      trim: true,
      minlength: [2, 'Action item must be at least 2 characters'],
      maxlength: [240, 'Action item must be at most 240 characters'],
    },
    completed: {
      type: Boolean,
      default: false,
    },
  },
  { _id: true }
);

const incidentSchema = new mongoose.Schema(
  {
    incidentKey: {
      type: String,
      unique: true,
      trim: true,
    },
    title: {
      type: String,
      required: [true, 'Incident title is required'],
      trim: true,
      minlength: [4, 'Incident title must be at least 4 characters'],
      maxlength: [140, 'Incident title must be at most 140 characters'],
    },
    description: {
      type: String,
      required: [true, 'Incident description is required'],
      trim: true,
      minlength: [10, 'Incident description must be at least 10 characters'],
      maxlength: [2000, 'Incident description must be at most 2000 characters'],
    },
    service: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Service',
      required: [true, 'Affected service is required'],
    },
    severity: {
      type: String,
      enum: {
        values: INCIDENT_SEVERITIES,
        message: 'Severity must be P1, P2, P3, or P4',
      },
      required: true,
      default: 'P2',
    },
    status: {
      type: String,
      enum: {
        values: INCIDENT_STATUSES,
        message: 'Status must be Investigating, Identified, Monitoring, or Resolved',
      },
      default: 'Investigating',
    },
    assignee: {
      type: String,
      trim: true,
      maxlength: [60, 'Assignee must be at most 60 characters'],
      default: 'Unassigned',
    },
    rootCause: {
      type: String,
      trim: true,
      maxlength: [1000, 'Root cause must be at most 1000 characters'],
      default: '',
    },
    timeline: {
      type: [timelineEntrySchema],
      default: [],
    },
    actionItems: {
      type: [actionItemSchema],
      default: [],
    },
    resolvedAt: {
      type: Date,
      default: null,
    },
  },
  { timestamps: true }
);

incidentSchema.index({ status: 1, severity: 1, createdAt: -1 });
incidentSchema.index({ service: 1, status: 1 });

incidentSchema.pre('save', async function assignIncidentKey(next) {
  if (!this.incidentKey) {
    const lastIncident = await mongoose
      .model('Incident')
      .findOne({}, { incidentKey: 1 })
      .sort({ createdAt: -1, _id: -1 })
      .lean();

    let nextNumber = 1001;
    if (lastIncident?.incidentKey) {
      const match = /^INC-(\d+)$/.exec(lastIncident.incidentKey);
      if (match) {
        nextNumber = Number(match[1]) + 1;
      }
    }
    this.incidentKey = `INC-${nextNumber}`;
  }

  if (this.status === 'Resolved' && !this.resolvedAt) {
    this.resolvedAt = new Date();
  } else if (this.status !== 'Resolved' && this.resolvedAt) {
    this.resolvedAt = null;
  }

  next();
});

export const Incident = mongoose.model('Incident', incidentSchema);
