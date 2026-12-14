import mongoose from 'mongoose';

export const SERVICE_TIERS = ['Tier 1 - Critical', 'Tier 2 - High', 'Tier 3 - Standard'];
export const SERVICE_STATUSES = [
  'Operational',
  'Degraded',
  'Partial Outage',
  'Major Outage',
  'Maintenance',
];

const serviceSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Service name is required'],
      trim: true,
      minlength: [2, 'Service name must be at least 2 characters'],
      maxlength: [80, 'Service name must be at most 80 characters'],
      unique: true,
    },
    slug: {
      type: String,
      trim: true,
      lowercase: true,
      unique: true,
    },
    ownerTeam: {
      type: String,
      required: [true, 'Owner team is required'],
      trim: true,
      minlength: [2, 'Owner team must be at least 2 characters'],
      maxlength: [60, 'Owner team must be at most 60 characters'],
    },
    tier: {
      type: String,
      enum: {
        values: SERVICE_TIERS,
        message: 'Tier must be one of: Tier 1 - Critical, Tier 2 - High, Tier 3 - Standard',
      },
      default: 'Tier 2 - High',
    },
    status: {
      type: String,
      enum: {
        values: SERVICE_STATUSES,
        message: 'Invalid service status',
      },
      default: 'Operational',
    },
    endpointUrl: {
      type: String,
      trim: true,
      default: '',
      validate: {
        validator(value) {
          if (!value) return true;
          try {
            const parsed = new URL(value);
            return parsed.protocol === 'http:' || parsed.protocol === 'https:';
          } catch {
            return false;
          }
        },
        message: 'Endpoint URL must be a valid http:// or https:// URL',
      },
    },
    description: {
      type: String,
      trim: true,
      maxlength: [400, 'Description must be at most 400 characters'],
      default: '',
    },
  },
  { timestamps: true }
);

serviceSchema.pre('validate', function generateSlug(next) {
  if (this.name && (!this.slug || this.isModified('name'))) {
    this.slug = this.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }
  next();
});

export const Service = mongoose.model('Service', serviceSchema);
