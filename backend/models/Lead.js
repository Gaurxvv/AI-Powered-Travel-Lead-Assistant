const mongoose = require('mongoose');

const LeadSchema = new mongoose.Schema(
  {
    conversationId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    customer: {
      name: { type: String, default: null },
      phone: { type: String, default: null },
      email: { type: String, default: null },
    },
    travel: {
      destination: { type: String, default: null },
      departureCity: { type: String, default: null },
      travelDate: { type: String, default: null },
      travellers: { type: String, default: null },
      budget: { type: String, default: null },
      duration: { type: String, default: null },
      tripType: { type: String, default: null },
      specialRequirements: { type: String, default: null },
    },
    qualification: {
      leadScore: { type: Number, default: 0 },
      confidence: { type: String, enum: ['Low', 'Medium', 'High'], default: 'Low' },
      reason: { type: String, default: '' },
      summary: { type: String, default: '' },
      intentHistory: [
        {
          turn: { type: Number },
          intentSubScore: { type: Number, default: 0 },
          engagementSignal: { type: String, enum: ['high', 'normal', 'low'], default: 'normal' },
          intentReason: { type: String, default: '' },
          timestamp: { type: Date, default: Date.now },
        },
      ],
    },
    status: {
      type: String,
      enum: ['active', 'qualified', 'abandoned'],
      default: 'active',
    },
    phase: {
      type: String,
      default: 'DISCOVERY',
    },
    contactDeclined: {
      type: Boolean,
      default: false,
    },
    history: [
      {
        role: { type: String, enum: ['user', 'assistant'], required: true },
        content: { type: String, required: true },
        timestamp: { type: Date, default: Date.now },
      },
    ],
  },
  {
    timestamps: true,
  }
);

const MongooseLead = mongoose.model('Lead', LeadSchema, 'leads');

// In-Memory Storage Fallback
const memoryStore = new Map();

class HybridLead {
  static findOne(query) {
    if (mongoose.connection.readyState === 1) {
      return MongooseLead.findOne(query);
    }
    const convId = query ? query.conversationId : null;
    const item = memoryStore.get(convId) || null;
    return Promise.resolve(item);
  }

  static find(query = {}) {
    if (mongoose.connection.readyState === 1) {
      return MongooseLead.find(query);
    }
    const leads = Array.from(memoryStore.values());
    const chainable = {
      sort: () => chainable,
      limit: () => chainable,
      then: (resolve) => resolve(leads),
      catch: () => chainable,
    };
    return chainable;
  }

  static deleteOne(query) {
    if (mongoose.connection.readyState === 1) {
      return MongooseLead.deleteOne(query);
    }
    const convId = query ? query.conversationId : null;
    memoryStore.delete(convId);
    return Promise.resolve({ deletedCount: 1 });
  }

  constructor(data = {}) {
    if (mongoose.connection.readyState === 1) {
      return new MongooseLead(data);
    }
    this.conversationId = data.conversationId;
    this.customer = data.customer || { name: null, phone: null, email: null };
    this.travel = data.travel || {
      destination: null,
      departureCity: null,
      travelDate: null,
      travellers: null,
      budget: null,
      duration: null,
      tripType: null,
      specialRequirements: null,
    };
    this.qualification = data.qualification || {
      leadScore: 0,
      confidence: 'Low',
      reason: '',
      summary: '',
      intentHistory: [],
    };
    this.status = data.status || 'active';
    this.phase = data.phase || 'DISCOVERY';
    this.contactDeclined = data.contactDeclined || false;
    this.history = data.history || [];
    this.createdAt = new Date();
    this.updatedAt = new Date();
  }

  save() {
    if (mongoose.connection.readyState === 1 && this instanceof MongooseLead) {
      return this.save();
    }
    this.updatedAt = new Date();
    memoryStore.set(this.conversationId, this);
    return Promise.resolve(this);
  }
}

module.exports = HybridLead;
