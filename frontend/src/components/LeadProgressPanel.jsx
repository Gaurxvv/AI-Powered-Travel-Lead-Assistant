import React, { useState } from 'react';
import {
  User,
  Phone,
  Mail,
  MapPin,
  Calendar,
  Users,
  DollarSign,
  Clock,
  Compass,
  Star,
  ChevronUp,
  ChevronDown,
  Briefcase,
  AlertCircle,
  Plane,
} from 'lucide-react';

export default function LeadProgressPanel({ leadState, debugInfo }) {
  const [showCustomer, setShowCustomer] = useState(true);
  const [showTravel, setShowTravel] = useState(true);

  if (!leadState) {
    return (
      <div style={{ padding: '20px', color: 'var(--text-muted)', fontSize: '0.85rem' }}>
        Loading lead details...
      </div>
    );
  }

  const {
    customer = {},
    travel = {},
    qualification = {},
    status = 'active',
    contactDeclined = false,
  } = leadState;

  const leadScore = qualification.leadScore || 0;
  const confidence = qualification.confidence || 'Low';

  const travelFields = [
    { key: 'destination', label: 'Destination', icon: MapPin, iconColor: '#8b5cf6', val: travel.destination },
    { key: 'departureCity', label: 'Departure', icon: Plane, iconColor: '#c084fc', val: travel.departureCity },
    { key: 'travelDate', label: 'Date', icon: Calendar, iconColor: '#c084fc', val: travel.travelDate },
    { key: 'travellers', label: 'Travellers', icon: Users, iconColor: '#60a5fa', val: travel.travellers },
    { key: 'budget', label: 'Budget', icon: DollarSign, iconColor: '#10b981', val: travel.budget },
    { key: 'duration', label: 'Duration', icon: Clock, iconColor: '#3b82f6', val: travel.duration },
    { key: 'tripType', label: 'Trip Type', icon: Compass, iconColor: '#8b5cf6', val: travel.tripType },
    { key: 'specialRequirements', label: 'Special Reqs', icon: Star, iconColor: '#8b5cf6', val: travel.specialRequirements },
  ];

  const customerFields = [
    { key: 'name', label: 'Name', icon: User, val: customer.name },
    { key: 'phone', label: 'Phone', icon: Phone, val: customer.phone },
    { key: 'email', label: 'Email', icon: Mail, val: customer.email },
  ];

  const getConfidenceColor = (conf) => {
    if (conf === 'High') return '#10b981';
    if (conf === 'Medium') return '#3b82f6';
    return '#f59e0b';
  };

  return (
    <div
      style={{
        height: '100%',
        minHeight: 0,
        overflowY: 'auto',
        padding: '20px',
        background: 'var(--bg-main)',
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
        borderLeft: '1px solid var(--border-color)',
        transition: 'background-color 0.2s ease',
      }}
    >
      {/* Top Banner Card */}
      <div
        style={{
          background: 'var(--bg-card)',
          borderRadius: '16px',
          padding: '18px',
          border: '1px solid var(--border-color)',
          display: 'flex',
          flexDirection: 'column',
          gap: '14px',
          flexShrink: 0,
        }}
      >
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '10px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', background: 'var(--status-active-bg)', color: 'var(--status-active-text)', padding: '3px 10px', borderRadius: '20px', fontSize: '0.75rem', fontWeight: 600, whiteSpace: 'nowrap' }}>
              <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#10b981' }}></span> {status.charAt(0).toUpperCase() + status.slice(1)}
            </span>
            {contactDeclined && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', padding: '3px 10px', borderRadius: '20px', fontSize: '0.75rem', fontWeight: 600, whiteSpace: 'nowrap' }}>
                <AlertCircle size={12} /> Contact Declined
              </span>
            )}
          </div>

          <div style={{ fontSize: '0.8rem', color: 'var(--text-sub)', display: 'flex', alignItems: 'center', gap: '5px', whiteSpace: 'nowrap' }}>
            Confidence:
            <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', background: getConfidenceColor(confidence) }}></span>
            <strong style={{ color: 'var(--text-main)' }}>{confidence}</strong>
          </div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end', paddingTop: '4px' }}>
          <div>
            <div style={{ fontSize: '0.88rem', fontWeight: 700, color: 'var(--text-main)' }}>
              Buying Intent Score
            </div>
          </div>
          <div style={{ fontSize: '1.4rem', fontWeight: 800, color: 'var(--text-main)', lineHeight: 1 }}>
            {leadScore}<span style={{ fontSize: '0.9rem', color: 'var(--text-muted)', fontWeight: 600 }}>/100</span>
          </div>
        </div>

        {/* Progress Bar */}
        <div style={{ height: '6px', background: 'var(--border-subtle)', borderRadius: '3px', overflow: 'hidden' }}>
          <div
            style={{
              height: '100%',
              width: `${leadScore}%`,
              background: leadScore >= 70 ? '#10b981' : 'var(--purple-primary)',
              transition: 'width 0.4s ease-out',
              borderRadius: '3px',
            }}
          />
        </div>

        {debugInfo && (
          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: 'var(--text-muted)', paddingTop: '4px', borderTop: '1px solid var(--border-subtle)' }}>
            <span>Specificity: {debugInfo.specificityScore}/70</span>
            <span>Intent: {debugInfo.intentSubScore}/30</span>
            <span>Bonus: +{debugInfo.contactBonus}</span>
          </div>
        )}
      </div>

      {/* Customer Details Section */}
      <div style={{ background: 'var(--bg-card)', borderRadius: '14px', border: '1px solid var(--border-color)', padding: '16px', flexShrink: 0 }}>
        <div
          onClick={() => setShowCustomer(!showCustomer)}
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)', letterSpacing: '0.04em' }}>
            <User size={16} style={{ color: '#3b82f6' }} />
            CUSTOMER DETAILS
          </div>
          <button style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
            {showCustomer ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        </div>

        {showCustomer && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', marginTop: '12px' }}>
            {customerFields.map(({ key, label, icon: Icon, val }) => {
              const hasVal = Boolean(val && String(val).trim());
              return (
                <div
                  key={key}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '8px 12px',
                    borderRadius: '8px',
                    background: hasVal ? 'var(--status-active-bg)' : 'transparent',
                    border: '1px solid',
                    borderColor: hasVal ? 'var(--status-active-text)' : 'var(--border-subtle)',
                    fontSize: '0.85rem',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--text-sub)' }}>
                    <Icon size={14} style={{ color: '#3b82f6' }} />
                    <span style={{ fontWeight: 500 }}>{label}</span>
                  </div>
                  <div style={{ fontWeight: 600, color: hasVal ? 'var(--status-active-text)' : 'var(--text-muted)' }}>
                    {hasVal ? val : '—'}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Travel Parameters Section */}
      <div style={{ background: 'var(--bg-card)', borderRadius: '14px', border: '1px solid var(--border-color)', padding: '16px', flexShrink: 0 }}>
        <div
          onClick={() => setShowTravel(!showTravel)}
          style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', cursor: 'pointer' }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '0.82rem', fontWeight: 700, color: 'var(--text-main)', letterSpacing: '0.04em' }}>
            <Briefcase size={16} style={{ color: '#3b82f6' }} />
            TRAVEL PARAMETERS
          </div>
          <button style={{ background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
            {showTravel ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
          </button>
        </div>

        {showTravel && (
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '12px' }}>
            {travelFields.map(({ key, label, icon: Icon, iconColor, val }) => {
              const hasVal = Boolean(val && String(val).trim());
              return (
                <div
                  key={key}
                  style={{
                    padding: '10px 12px',
                    borderRadius: '10px',
                    background: hasVal ? 'var(--purple-light)' : 'transparent',
                    border: '1px solid',
                    borderColor: hasVal ? 'var(--purple-border)' : 'var(--border-subtle)',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                  }}
                >
                  <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 500 }}>
                    <Icon size={13} style={{ color: iconColor }} />
                    {label}
                  </div>
                  <div style={{ fontSize: '0.85rem', fontWeight: 600, color: hasVal ? 'var(--text-main)' : 'var(--text-muted)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                    {hasVal ? val : '—'}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
